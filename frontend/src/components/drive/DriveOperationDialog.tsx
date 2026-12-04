import { useEffect, useState } from "react";
import { Dialog } from "../ui/Dialog";
import FolderPicker from "./FolderPicker";
import { bulkMoveFolders, copyFolder, deleteFolder, deleteFolders, moveFolder, renameFolder } from "../../services/folders";
import { copyDocument, deleteDocument, deleteDocuments, getDocumentMutationError, moveDocument, renameDocument } from "../../services/documents";
import type { DriveEntry } from "../../services/drive";

export type DriveOperation = "rename" | "delete" | "copy" | "move";
type Feedback = { variant: "success" | "error"; title: string; message?: string };

export default function DriveOperationDialog({ action, entries, currentFolderId, onClose, onFinished }: {
  action: DriveOperation | null; entries: DriveEntry[]; currentFolderId: string | null;
  onClose: () => void; onFinished: (feedback: Feedback, changed: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [targetId, setTargetId] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    setName(entries.length === 1 ? entries[0].name : ""); setTargetId(undefined); setError(""); setConfirmDelete(false);
  }, [action, entries.map((entry) => entry.id).join(",")]);

  const single = entries.length === 1 ? entries[0] : null;
  const folders = entries.filter((entry) => entry.kind === "folder");
  const documents = entries.filter((entry) => entry.kind === "document");
  const isHardDelete = action === "delete" && folders.length > 0;
  const title = action === "rename" ? "Đổi tên" : action === "delete" ? "Xác nhận xóa" : action === "copy" ? "Sao chép vào thư mục" : "Di chuyển vào thư mục";
  const canSubmit = action === "rename" ? Boolean(single && name.trim() && name.trim() !== single.name)
    : action === "delete" ? confirmDelete
      : targetId !== undefined && (action !== "copy" || targetId !== null || documents.length > 0);

  const submit = async () => {
    if (!action || busy || !canSubmit) return;
    setBusy(true); setError("");
    let changed = false;
    try {
      if (action === "rename" && single) {
        if (single.kind === "folder") await renameFolder(single.id, name.trim()); else await renameDocument(single.id, name.trim());
        changed = true;
      } else if (action === "delete") {
        const outcomes = await Promise.allSettled([
          folders.length ? (folders.length === 1 ? deleteFolder(folders[0].id) : deleteFolders(folders.map((entry) => entry.id))) : Promise.resolve(),
          documents.length ? (documents.length === 1 ? deleteDocument(documents[0].id) : deleteDocuments(documents.map((entry) => entry.id))) : Promise.resolve(),
        ]);
        const successCount = outcomes.reduce((sum, result, index) => sum + (result.status === "fulfilled" ? (index === 0 ? folders.length : documents.length) : 0), 0);
        const failedCount = entries.length - successCount;
        changed = successCount > 0;
        if (failedCount) {
          const reason = outcomes.find((result) => result.status === "rejected");
          const detail = reason?.status === "rejected" ? getDocumentMutationError(reason.reason) : "Thao tác bị Backend từ chối.";
          if (!changed) throw new Error(detail);
          onFinished({ variant: "error", title: `Đã xóa ${successCount}/${entries.length} mục`, message: detail }, true);
          return;
        }
      } else if (action === "copy" && single) {
        if (single.kind === "folder") {
          if (!targetId) throw new Error("Chọn thư mục đích trước khi sao chép folder.");
          await copyFolder(single.id, targetId);
        } else await copyDocument(single.id, targetId ?? undefined);
        changed = true;
      } else if (action === "move" && targetId !== undefined) {
        const destination = targetId;
        const outcomes = folders.length > 1 && documents.length === 0 && destination
          ? await Promise.allSettled([bulkMoveFolders(folders.map((entry) => entry.id), destination)])
          : await Promise.allSettled(entries.map((entry) => entry.kind === "folder" ? moveFolder(entry.id, destination) : destination ? moveDocument(entry.id, destination) : Promise.reject(new Error("Không thể di chuyển tệp về My Drive root theo API hiện có."))));
        const successCount = outcomes.reduce((sum, result) => sum + (result.status === "fulfilled" ? (folders.length > 1 && documents.length === 0 && destination ? folders.length : 1) : 0), 0);
        const failedCount = entries.length - successCount;
        changed = successCount > 0;
        if (failedCount) {
          const reason = outcomes.find((result) => result.status === "rejected");
          const detail = reason?.status === "rejected" ? getDocumentMutationError(reason.reason) : "Thao tác bị Backend từ chối.";
          if (!changed) throw new Error(detail);
          onFinished({ variant: "error", title: `Đã di chuyển ${successCount}/${entries.length} mục`, message: detail }, true);
          return;
        }
      }
      onFinished({ variant: "success", title: action === "delete" ? `Đã xóa ${entries.length} mục` : action === "move" ? `Đã di chuyển ${entries.length} mục` : action === "copy" ? "Đã sao chép mục" : "Đã đổi tên mục" }, changed);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : getDocumentMutationError(cause));
    } finally { setBusy(false); }
  };

  return <Dialog open={Boolean(action)} title={title} description={entries.length > 1 ? `${entries.length} mục được chọn` : single?.name} onClose={onClose} closeDisabled={busy}>
    {action === "rename" && single && <label className="field-label">Tên mới<input className="input" autoFocus maxLength={255} value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void submit(); }} /></label>}
    {action === "delete" && <div className="drive-operation-delete"><p>Bạn sắp xóa {entries.length > 1 ? <strong>{entries.length} mục</strong> : <strong>{single?.name}</strong>}.</p>{isHardDelete && <p className="drive-operation-warning">Xóa folder sẽ xóa vĩnh viễn toàn bộ folder con và file bên trong. Đây không phải thao tác chuyển vào Thùng rác.</p>}<label><input type="checkbox" checked={confirmDelete} onChange={(event) => setConfirmDelete(event.target.checked)} /> Tôi xác nhận muốn xóa {entries.length > 1 ? "các mục này" : "mục này"}.</label></div>}
    {(action === "copy" || action === "move") && <><p className="folder-picker-description">{action === "copy" ? "Chọn thư mục sẽ chứa bản sao." : "Chọn vị trí mới cho mục đã chọn."}</p><FolderPicker value={targetId} onChange={setTargetId} allowRoot={action === "move" && folders.length > 0 && documents.length === 0} rootDisabled={currentFolderId === null} blockedIds={[...folders.map((entry) => entry.id), ...(action === "move" && currentFolderId ? [currentFolderId] : [])]} /></>}
    {error && <p className="drive-operation-error" role="alert">{error}</p>}
    <div className="ui-dialog-actions"><button type="button" className="button button-secondary" disabled={busy} onClick={onClose}>Hủy</button><button type="button" className={`button ${action === "delete" ? "button-danger" : "button-primary"}`} disabled={busy || !canSubmit} onClick={() => void submit()}>{busy ? "Đang xử lý…" : action === "rename" ? "Lưu tên" : action === "delete" ? "Xóa" : action === "copy" ? "Sao chép" : "Di chuyển"}</button></div>
  </Dialog>;
}
