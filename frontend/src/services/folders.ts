import axios from "axios";
import api from "./api";

export interface FilterFolder { id: string; name: string; parentId?: string | null; ownerId?: string; createdAt?: string; updatedAt?: string; }
export interface FilterPage<T> { content: T[]; pageNo: number; pageSize: number; totalElements: number; totalPages: number; last: boolean; }
export async function filterFolders(params: { name?: string; parentId?: string; pageNo: number; pageSize: number; sortBy: string; sortDir: string }, signal?: AbortSignal) {
  const response = await api.get<BackendEnvelope<FilterPage<FilterFolder>>>("/folders/filter", { params, signal });
  return response.data.data;
}

interface BackendEnvelope<T> {
  data: T;
}

interface BackendFolder {
  id: string;
  name: string;
  parentId?: string | null;
  updatedAt?: string;
}

export interface FolderTreeNode { id: string; name: string; hasChildren: boolean; children: FolderTreeNode[]; }
interface BackendFolderTree { folders: FolderTreeNode[]; }
interface BackendFolderResponse { id: string; name: string; parentId?: string | null; updatedAt?: string; }

export async function getFolderTree(parentId?: string): Promise<FolderTreeNode[]> {
  const response = await api.get<BackendEnvelope<BackendFolderTree>>("/folders/tree", { params: parentId ? { parentId } : undefined });
  return response.data.data.folders;
}

export async function renameFolder(id: string, name: string): Promise<void> {
  await api.patch<BackendEnvelope<BackendFolderResponse>>(`/folders/${id}`, { name });
}

export async function moveFolder(id: string, targetFolderId: string | null): Promise<void> {
  await api.patch<BackendEnvelope<BackendFolderResponse>>(`/folders/${id}`, targetFolderId ? { parentId: targetFolderId } : { moveToRoot: true });
}

export async function deleteFolder(id: string): Promise<void> {
  await api.delete<BackendEnvelope<null>>(`/folders/${id}`);
}

export async function deleteFolders(ids: string[]): Promise<void> {
  await api.post<BackendEnvelope<null>>("/folders/bulk-delete", { ids });
}

export async function copyFolder(id: string, targetFolderId: string): Promise<void> {
  await api.post<BackendEnvelope<BackendFolderResponse>>(`/folders/${id}/copy`, { targetFolderId });
}

export async function bulkMoveFolders(ids: string[], targetFolderId: string): Promise<void> {
  await api.post<BackendEnvelope<null>>("/folders/bulk-move", { ids, targetFolderId });
}

export interface CreatedFolder {
  id: string;
  name: string;
  parentId: string | null;
  updatedAt?: string;
}

export async function createFolder(name: string, parentId: string | null): Promise<CreatedFolder> {
  const response = await api.post<BackendEnvelope<BackendFolder>>("/folders", { name, parentId });
  const folder = response.data.data;
  return {
    id: folder.id,
    name: folder.name,
    parentId: folder.parentId ?? null,
    updatedAt: folder.updatedAt,
  };
}

export function getFolderMutationError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 400) return "Tên thư mục không hợp lệ hoặc vượt quá 255 ký tự.";
    if (status === 403) return "Bạn không có quyền tạo thư mục tại vị trí này.";
    if (status === 404) return "Thư mục cha không còn tồn tại.";
    const message = (error.response?.data as { message?: unknown } | undefined)?.message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Không thể tạo thư mục. Vui lòng thử lại.";
}
