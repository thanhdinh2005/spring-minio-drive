import axios from "axios";

// Public requests intentionally use a client with no auth interceptor/token.
const publicApi = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL, timeout: 20_000 });
interface BackendEnvelope<T> { data: T; }
export interface PublicDriveEntry {
  itemType: "FOLDER" | "DOCUMENT";
  id: string;
  name: string;
  hasChildren: boolean;
  size?: number | null;
  mimeType?: string | null;
  itemUrl?: string | null;
  downloadUrl?: string | null;
  previewUrl?: string | null;
}
export interface PublicFolderContents {
  folder: { id: string; name: string };
  items: PublicDriveEntry[];
  pageNo: number; pageSize: number; totalElements: number; totalPages: number; last: boolean;
}
interface PublicPresignedUrl { url: string; expiresIn: number; }

export async function getPublicFolderContents(token: string, folderId?: string): Promise<PublicFolderContents> {
  const path = folderId ? `/public/folders/${encodeURIComponent(token)}/folders/${encodeURIComponent(folderId)}` : `/public/folders/${encodeURIComponent(token)}`;
  const response = await publicApi.get<BackendEnvelope<PublicFolderContents>>(path, { headers: { "Cache-Control": "no-store" } });
  return response.data.data;
}
export async function getPublicDownloadUrl(token: string, documentId: string): Promise<PublicPresignedUrl> {
  const response = await publicApi.get<BackendEnvelope<PublicPresignedUrl>>(`/public/folders/${encodeURIComponent(token)}/documents/${encodeURIComponent(documentId)}/download-url`, { headers: { "Cache-Control": "no-store" } });
  return response.data.data;
}
export function getPublicError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const body = error.response?.data as { message?: unknown } | undefined;
    if (status === 404) return "Liên kết công khai không hợp lệ hoặc đã bị thu hồi.";
    if (status === 401 || status === 403) return "Backend không cho phép truy cập public link này.";
    if (typeof body?.message === "string" && body.message.trim()) return body.message;
    if (!error.response) return "Không kết nối được tới public API. Hãy kiểm tra mạng hoặc API URL.";
  }
  return "Không tải được nội dung public folder.";
}
