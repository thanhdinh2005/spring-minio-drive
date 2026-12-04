import axios from "axios";
import api from "./api";

interface BackendEnvelope<T> {
  data: T;
}

interface BackendFolder {
  id: string;
  name: string;
  ownerId?: string;
  parentId?: string | null;
  parentName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface BackendFolderContents {
  folder: { id: string; name: string };
  items: Array<{
    itemType: string;
    id: string;
    name: string;
    hasChildren: boolean;
    size?: number | null;
    mimeType?: string | null;
  }>;
  pageNo: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

interface BackendFolderPath {
  path: Array<{ id: string; name: string }>;
}

export type DriveSortField = "name" | "updatedAt" | "createdAt" | "id";
export type DriveSortDirection = "asc" | "desc";

export interface DriveEntry {
  id: string;
  name: string;
  kind: "folder" | "document";
  hasChildren?: boolean;
  size?: number;
  mimeType?: string;
  createdAt?: string;
  updatedAt?: string;
  ownerId?: string;
}

export interface DrivePathItem {
  id: string;
  name: string;
}

export interface DrivePage {
  folder?: DriveEntry;
  path: DrivePathItem[];
  entries: DriveEntry[];
  pageNo: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
  paginationMode: "client" | "server";
}

export interface DrivePageQuery {
  pageNo: number;
  pageSize: number;
  sortBy: DriveSortField;
  sortDir: DriveSortDirection;
}

function toFolderEntry(folder: BackendFolder): DriveEntry {
  return {
    id: folder.id,
    name: folder.name,
    kind: "folder",
    ownerId: folder.ownerId,
    createdAt: folder.createdAt,
    updatedAt: folder.updatedAt,
  };
}

function toContentEntry(item: BackendFolderContents["items"][number]): DriveEntry {
  if (item.itemType !== "FOLDER" && item.itemType !== "DOCUMENT") {
    throw new Error(`Loại nội dung Drive chưa được hỗ trợ: ${item.itemType}`);
  }
  return {
    id: item.id,
    name: item.name,
    kind: item.itemType === "FOLDER" ? "folder" : "document",
    hasChildren: item.hasChildren,
    size: item.size ?? undefined,
    mimeType: item.mimeType ?? undefined,
  };
}

function compareValues(a: string | number | undefined, b: string | number | undefined, direction: DriveSortDirection) {
  const sign = direction === "asc" ? 1 : -1;
  if (a === undefined && b === undefined) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return (a - b) * sign;
  return String(a).localeCompare(String(b), undefined, { sensitivity: "base", numeric: true }) * sign;
}

function sortRootFolders(folders: DriveEntry[], query: DrivePageQuery) {
  return [...folders].sort((a, b) => {
    const left = query.sortBy === "id" ? a.id : query.sortBy === "createdAt" ? a.createdAt : query.sortBy === "updatedAt" ? a.updatedAt : a.name;
    const right = query.sortBy === "id" ? b.id : query.sortBy === "createdAt" ? b.createdAt : query.sortBy === "updatedAt" ? b.updatedAt : b.name;
    return compareValues(left, right, query.sortDir) || a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

export async function getRootDrivePage(query: DrivePageQuery, signal?: AbortSignal): Promise<DrivePage> {
  const response = await api.get<BackendEnvelope<BackendFolder[]>>("/folders/root", { signal });
  const folders = response.data.data.map(toFolderEntry);
  const sorted = sortRootFolders(folders, query);
  const pageNo = Math.max(0, query.pageNo);
  const pageSize = Math.max(1, query.pageSize);
  const totalPages = Math.ceil(sorted.length / pageSize);
  const start = pageNo * pageSize;

  return {
    path: [],
    entries: sorted.slice(start, start + pageSize),
    pageNo,
    pageSize,
    totalElements: sorted.length,
    totalPages,
    last: totalPages === 0 || pageNo >= totalPages - 1,
    paginationMode: "client",
  };
}

export async function getFolderDrivePage(folderId: string, query: DrivePageQuery, signal?: AbortSignal): Promise<DrivePage> {
  const [folderResponse, contentsResponse, pathResponse] = await Promise.all([
    api.get<BackendEnvelope<BackendFolder>>(`/folders/${folderId}`, { signal }),
    api.get<BackendEnvelope<BackendFolderContents>>(`/folders/${folderId}/contents`, {
      params: query,
      signal,
    }),
    api.get<BackendEnvelope<BackendFolderPath>>(`/folders/${folderId}/path`, { signal }),
  ]);

  const folder = toFolderEntry(folderResponse.data.data);
  const contents = contentsResponse.data.data;
  return {
    folder,
    path: pathResponse.data.data.path.map(({ id, name }) => ({ id, name })),
    entries: contents.items.map(toContentEntry),
    pageNo: contents.pageNo,
    pageSize: contents.pageSize,
    totalElements: contents.totalElements,
    totalPages: contents.totalPages,
    last: contents.last,
    paginationMode: "server",
  };
}

export function getDriveErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401) return "Phiên đăng nhập không còn hợp lệ. Hãy đăng nhập lại rồi thử tiếp.";
    if (status === 403) return "Bạn không có quyền xem nội dung này.";
    if (status === 404) return "Thư mục không tồn tại hoặc đã bị xóa.";
    const backendMessage = (error.response?.data as { message?: unknown } | undefined)?.message;
    if (typeof backendMessage === "string" && backendMessage.trim()) return backendMessage;
  }
  return "Không thể tải nội dung Drive. Kiểm tra kết nối rồi thử lại.";
}
