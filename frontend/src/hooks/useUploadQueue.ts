import { useCallback, useRef, useState } from "react";
import { ALLOWED_UPLOAD_MIME_TYPES, getUploadErrorMessage, MAX_UPLOAD_BYTES, uploadDocument } from "../services/documents";

export type UploadStatus = "pending" | "uploading" | "success" | "failed";

export interface UploadQueueRow {
  id: string;
  file: File;
  folderId: string;
  status: UploadStatus;
  progress: number | null;
  error?: string;
  retryable: boolean;
}

interface UploadTask {
  id: string;
  file: File;
  folderId: string;
}

function validateFile(file: File) {
  if (file.size === 0) return "Tệp rỗng, hãy chọn tệp khác.";
  if (file.size > MAX_UPLOAD_BYTES) return "Tệp vượt giới hạn 10 MiB mỗi tệp.";
  if (!file.type || !ALLOWED_UPLOAD_MIME_TYPES.has(file.type.toLowerCase())) return "Định dạng tệp không nằm trong danh sách Backend hỗ trợ.";
  return "";
}

export function useUploadQueue(onUploadsComplete: () => Promise<boolean>) {
  const queueRef = useRef<UploadTask[]>([]);
  const processingRef = useRef(false);
  const nextIdRef = useRef(0);
  const [rows, setRows] = useState<UploadQueueRow[]>([]);
  const [storageWarning, setStorageWarning] = useState("");

  const updateRow = useCallback((id: string, update: Partial<UploadQueueRow>) => {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...update } : row));
  }, []);

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    let uploadedAny = false;

    try {
      while (queueRef.current.length > 0) {
        const task = queueRef.current.shift();
        if (!task) continue;
        setRows((current) => current.map((row) => row.id === task.id ? { ...row, status: "uploading", progress: null, error: "", retryable: true } : row));
        try {
          await uploadDocument(task.folderId, task.file, (progress) => updateRow(task.id, { progress }));
          updateRow(task.id, { status: "success", progress: 100, error: "", retryable: false });
          uploadedAny = true;
        } catch (requestError) {
          updateRow(task.id, { status: "failed", progress: null, error: getUploadErrorMessage(requestError), retryable: true });
        }
      }

      if (uploadedAny) {
        try {
          const storageRefreshed = await onUploadsComplete();
          setStorageWarning(storageRefreshed ? "" : "Tệp đã tải lên, nhưng chưa làm mới được thông tin dung lượng.");
        } catch {
          setStorageWarning("Tệp đã tải lên, nhưng chưa làm mới được thông tin dung lượng.");
        }
      }
    } finally {
      processingRef.current = false;
      if (queueRef.current.length > 0) void processQueue();
    }
  }, [onUploadsComplete, updateRow]);

  const enqueue = useCallback((files: FileList | File[], folderId: string | null) => {
    if (!folderId) return;
    const additions: UploadQueueRow[] = Array.from(files).map((file) => {
      nextIdRef.current += 1;
      const error = validateFile(file);
      return {
        id: `${Date.now()}-${nextIdRef.current}`,
        file,
        folderId,
        status: error ? "failed" as const : "pending" as const,
        progress: null,
        error,
        retryable: false,
      };
    });
    if (additions.length === 0) return;
    setStorageWarning("");
    setRows((current) => [...current, ...additions]);
    const accepted = additions.filter((row) => row.status === "pending");
    queueRef.current.push(...accepted.map(({ id, file, folderId: targetId }) => ({ id, file, folderId: targetId })));
    if (accepted.length > 0) void processQueue();
  }, [processQueue]);

  const retry = useCallback((row: UploadQueueRow) => {
    if (!row.retryable) return;
    setStorageWarning("");
    updateRow(row.id, { status: "pending", progress: null, error: "", retryable: true });
    queueRef.current.push({ id: row.id, file: row.file, folderId: row.folderId });
    void processQueue();
  }, [processQueue, updateRow]);

  return {
    rows,
    storageWarning,
    activeCount: rows.filter((row) => row.status === "pending" || row.status === "uploading").length,
    enqueue,
    retry,
  };
}
