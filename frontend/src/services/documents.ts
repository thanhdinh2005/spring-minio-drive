import axios from "axios";
import api from "./api";

// Storage requests deliberately bypass the API client: presigned URLs may point
// at MinIO/RustFS or another host and must never receive the backend JWT.
const storageClient = axios.create({ timeout: 60_000 });

interface BackendEnvelope<T> {
  data: T;
}

interface BackendDocument {
  id: string;
  name: string;
  size: number;
  mimeType?: string | null;
  folderId: string;
  updatedAt?: string;
}

export interface DocumentDetails {
  id: string;
  name: string;
  size: number;
  mimeType?: string;
  folderId: string;
  createdAt?: string;
  updatedAt?: string;
}

interface BackendPresignedUrl { url: string; expiresIn: number; }
interface PresignedUrl { url: string; expiresIn: number; }

const toDocumentDetails = (document: BackendDocument & { createdAt?: string }): DocumentDetails => ({
  id: document.id, name: document.name, size: document.size,
  mimeType: document.mimeType ?? undefined, folderId: document.folderId,
  createdAt: document.createdAt, updatedAt: document.updatedAt,
});

export interface FilterDocument extends DocumentDetails { ownerId?: string; }
export interface DocumentFilterPage { content: FilterDocument[]; pageNo: number; pageSize: number; totalElements: number; totalPages: number; last: boolean; }
export async function filterDocuments(params: { name?: string; mimeType?: string; folderId?: string; pageNo: number; pageSize: number; sortBy: string; sortDir: string }, signal?: AbortSignal) {
  const response = await api.get<BackendEnvelope<DocumentFilterPage>>("/documents/filter", { params, signal });
  return response.data.data;
}

export async function getDocument(id: string): Promise<DocumentDetails> {
  const response = await api.get<BackendEnvelope<BackendDocument & { createdAt?: string }>>(`/documents/${id}`);
  return toDocumentDetails(response.data.data);
}

async function getPresignedUrl(id: string, purpose: "download" | "preview"): Promise<PresignedUrl> {
  const response = await api.get<BackendEnvelope<BackendPresignedUrl>>(`/documents/${id}/${purpose}-url`);
  return response.data.data;
}

export const getDownloadUrl = (id: string) => getPresignedUrl(id, "download");
export const getPreviewUrl = (id: string) => getPresignedUrl(id, "preview");

export async function renameDocument(id: string, name: string): Promise<void> {
  await api.patch<BackendEnvelope<BackendDocument>>(`/documents/${id}`, { name });
}

export async function moveDocument(id: string, folderId: string): Promise<void> {
  await api.patch<BackendEnvelope<BackendDocument>>(`/documents/${id}`, { folderId });
}

export async function deleteDocument(id: string): Promise<void> {
  await api.delete<BackendEnvelope<null>>(`/documents/${id}`);
}

export async function deleteDocuments(ids: string[]): Promise<void> {
  await api.post<BackendEnvelope<null>>("/documents/bulk-delete", { ids });
}

export async function copyDocument(id: string, targetFolderId?: string): Promise<void> {
  await api.post<BackendEnvelope<BackendDocument>>(`/documents/${id}/copy`, targetFolderId ? { targetFolderId } : {});
}

export function getDocumentMutationError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401) return "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.";
    if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
    if (status === 404) return "Tệp hoặc thư mục không còn tồn tại.";
    const body = error.response?.data as { message?: unknown } | undefined;
    if (typeof body?.message === "string" && body.message.trim()) return body.message;
  }
  return "Không thể hoàn tất thao tác. Hãy thử lại.";
}

export function isExpiredStorageUrl(error: unknown) {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  if (status !== 400 && status !== 403 && status !== 401) return false;
  const body = error.response?.data;
  if (!(body instanceof Blob)) return false;
  return body.text().then((text) => /<Code>(?:ExpiredToken|RequestExpired|InvalidToken|SignatureDoesNotMatch)<\/Code>|Request has expired/i.test(text));
}

export async function getStorageBlob(url: string): Promise<Blob> {
  const response = await storageClient.get<Blob>(url, { responseType: "blob" });
  return response.data;
}

export async function fetchPreview(id: string): Promise<{ blob: Blob; mimeType?: string }> {
  const presigned = await getPreviewUrl(id);
  try {
    const blob = await getStorageBlob(presigned.url);
    return { blob, mimeType: blob.type || undefined };
  } catch (error) {
    if (!(await isExpiredStorageUrl(error))) throw error;
    const refreshed = await getPreviewUrl(id);
    const blob = await getStorageBlob(refreshed.url);
    return { blob, mimeType: blob.type || undefined };
  }
}

export async function downloadDocument(id: string, fallbackName: string): Promise<void> {
  const presigned = await getDownloadUrl(id);
  let blob: Blob;
  try {
    blob = await getStorageBlob(presigned.url);
  } catch (error) {
    if (!(await isExpiredStorageUrl(error))) throw error;
    const refreshed = await getDownloadUrl(id);
    blob = await getStorageBlob(refreshed.url);
  }
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fallbackName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export function getDocumentActionError(error: unknown, action: "download" | "preview") {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401) return "Phiên đăng nhập không còn hợp lệ. Hãy đăng nhập lại.";
    if (status === 403) return "Bạn không có quyền truy cập tệp này.";
    if (status === 404) return "Tệp không còn tồn tại hoặc liên kết đã hết hạn.";
    if (!error.response) return "Không thể kết nối tới máy chủ lưu trữ. Hãy kiểm tra mạng hoặc cấu hình CORS.";
    if (status === 400) return "Liên kết tệp không hợp lệ hoặc đã hết hạn.";
  }
  return action === "preview" ? "Không thể tải nội dung xem trước. Liên kết có thể đã hết hạn hoặc tệp không khả dụng." : "Không thể tải tệp. Liên kết có thể đã hết hạn hoặc tệp không khả dụng.";
}

export interface UploadedDocument {
  id: string;
  name: string;
  size: number;
  mimeType?: string;
  folderId: string;
  updatedAt?: string;
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
  "application/x-zip-compressed",
  "text/plain",
  "text/csv",
]);

export async function uploadDocument(
  folderId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<UploadedDocument> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post<BackendEnvelope<BackendDocument>>(
    `/documents/${folderId}`,
    formData,
    {
      onUploadProgress: (event) => {
        if (event.total && event.total > 0) {
          onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      },
    },
  );

  const document = response.data.data;
  return {
    id: document.id,
    name: document.name,
    size: document.size,
    mimeType: document.mimeType ?? undefined,
    folderId: document.folderId,
    updatedAt: document.updatedAt,
  };
}

export function getUploadErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const body = error.response?.data as { code?: unknown; message?: unknown } | undefined;
    if (status === 413 || body?.code === "ERR_DOC_002") {
      return "Tệp vượt giới hạn 10 MiB hoặc dung lượng lưu trữ còn lại không đủ.";
    }
    if (status === 401) return "Phiên đăng nhập không còn hợp lệ. Hãy đăng nhập lại.";
    if (status === 403) return "Bạn không có quyền thêm tệp vào thư mục này.";
    if (status === 404) return "Thư mục đích không còn tồn tại.";
    if (typeof body?.message === "string" && body.message.trim()) return body.message;
  }
  return "Upload thất bại do lỗi kết nối hoặc lưu trữ. Bạn có thể thử lại tệp này.";
}
