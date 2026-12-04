import axios from "axios";
import api from "./api";

interface BackendEnvelope<T> { data: T; }
export type PermissionType = "VIEW" | "EDIT";
export type ShareRecipient = { type: "UUID"; value: string } | { type: "EMAIL"; value: string };
export interface DirectPermission { id: string; sharedWithUser: { id: string; email: string }; permissionType: PermissionType; }
export interface PermissionSource { permissionId: string; folderId: string; folderName: string; permission: PermissionType; inherited: boolean; grantedById: string; }
export interface EffectivePermission { userId: string; userName: string; userEmail: string; effectivePermission: PermissionType; sources: PermissionSource[]; }
export interface SharingDetails { resourceId: string; resourceName: string; ownerId: string; users: EffectivePermission[]; }
export interface PublicLink { publicToken: string; publicUrl: string; }
export interface SharedFolder { folderId: string; name: string; permissionType: PermissionType; sharedBy: string; }

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseShareRecipient(raw: string): ShareRecipient {
  const value = raw.trim();
  if (uuidPattern.test(value)) return { type: "UUID", value };
  if (emailPattern.test(value)) return { type: "EMAIL", value: value.toLowerCase() };
  throw new Error("Nhập UUID hợp lệ hoặc địa chỉ email hợp lệ.");
}

/** Central adapter: EMAIL is modeled for future support but is never sent to sharedWithUserId. */
export async function grantFolderPermission(folderId: string, recipient: ShareRecipient, permissionType: PermissionType): Promise<void> {
  if (recipient.type === "EMAIL") throw new Error("Backend hiện chỉ nhận UUID; chưa thể chia sẻ bằng email. Hãy dùng UUID tài khoản.");
  await api.post<BackendEnvelope<{ id: string; folderId: string; sharedWithUserId: string; permissionType: PermissionType }>>(
    `/folders/${folderId}/permissions`, { sharedWithUserId: recipient.value, permissionType },
  );
}

export async function getDirectPermissions(folderId: string): Promise<DirectPermission[]> {
  const response = await api.get<BackendEnvelope<DirectPermission[]>>(`/folders/${folderId}/permissions`);
  return response.data.data;
}
export async function getSharingDetails(folderId: string): Promise<SharingDetails> {
  const response = await api.get<BackendEnvelope<SharingDetails>>(`/folders/${folderId}/sharing-details`);
  return response.data.data;
}
export async function getFolderOwnerId(folderId: string): Promise<string> {
  const response = await api.get<BackendEnvelope<{ id: string; ownerId: string }>>(`/folders/${folderId}`);
  return response.data.data.ownerId;
}
export async function updatePermission(permissionId: string, permissionType: PermissionType): Promise<void> {
  await api.patch<BackendEnvelope<{ id: string; folderId: string; sharedWithUserId: string; permissionType: PermissionType }>>(`/permissions/${permissionId}`, { permissionType });
}
export async function revokePermission(permissionId: string): Promise<void> {
  await api.delete<BackendEnvelope<null>>(`/permissions/${permissionId}`);
}
export async function getSharedWithMe(): Promise<SharedFolder[]> {
  const response = await api.get<BackendEnvelope<SharedFolder[]>>("/shared-with-me");
  return response.data.data;
}
export async function createOrGetPublicLink(folderId: string): Promise<PublicLink> {
  const response = await api.post<BackendEnvelope<PublicLink>>(`/folders/${folderId}/public-link`);
  return response.data.data;
}
export async function revokePublicLink(folderId: string): Promise<void> {
  await api.delete<BackendEnvelope<null>>(`/folders/${folderId}/public-link`);
}

export function getSharingError(error: unknown) {
  if (error instanceof Error && !axios.isAxiosError(error)) return error.message;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const body = error.response?.data as { message?: unknown; code?: unknown } | undefined;
    if (status === 401) return "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.";
    if (status === 403) return "Bạn không có quyền quản lý chia sẻ của folder này. Chỉ owner trực tiếp mới được phép.";
    if (status === 404) return "Folder, người nhận hoặc quyền chia sẻ không còn tồn tại.";
    if (status === 409 || body?.code === "ERR_PERM_006") return "Folder này đã được chia sẻ với tài khoản đó.";
    if (typeof body?.message === "string" && body.message.trim()) return body.message;
    if (!error.response) return "Không thể kết nối tới máy chủ. Hãy kiểm tra mạng rồi thử lại.";
  }
  return "Không thể hoàn tất thao tác chia sẻ. Hãy thử lại.";
}
