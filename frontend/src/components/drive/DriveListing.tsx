import { Archive, Copy, Download, File, FileImage, FileSpreadsheet, FileText, Folder, FolderOpen, Grid2X2, List, MoreVertical, Pencil, Trash2, MoveRight, Share2 } from "lucide-react";
import type { MouseEvent } from "react";
import type { DriveEntry } from "../../services/drive";
import type { DriveOperation } from "./DriveOperationDialog";

function formatBytes(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"]; let value = bytes; let index = -1;
  do { value /= 1024; index += 1; } while (value >= 1024 && index < units.length - 1);
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}
function formatMimeType(mimeType?: string) {
  if (!mimeType) return "Tệp";
  const [type, subtype] = mimeType.split("/"); const extension = subtype?.split(".").at(-1)?.toUpperCase();
  if (type === "image") return "Hình ảnh"; if (type === "text") return subtype === "csv" ? "CSV" : "Văn bản";
  if (subtype === "pdf") return "PDF"; if (subtype?.includes("word") || subtype?.includes("document")) return "Tài liệu";
  if (subtype?.includes("sheet") || subtype?.includes("excel")) return "Bảng tính";
  if (subtype?.includes("presentation") || subtype?.includes("powerpoint")) return "Bản trình chiếu";
  if (subtype?.includes("zip")) return "Tệp nén"; return extension ? `Tệp ${extension}` : "Tệp";
}
function DocumentIcon({ mimeType }: { mimeType?: string }) {
  const type = mimeType?.split("/")[0]; const subtype = mimeType?.split("/")[1] ?? "";
  if (type === "image") return <FileImage size={19} />;
  if (subtype.includes("sheet") || subtype.includes("excel") || mimeType === "text/csv") return <FileSpreadsheet size={19} />;
  if (subtype.includes("zip")) return <Archive size={19} />;
  if (type === "text" || subtype === "pdf" || subtype.includes("word") || subtype.includes("document")) return <FileText size={19} />;
  return <File size={19} />;
}
function formatDate(value?: string) {
  if (!value) return "—"; const date = new Date(value); if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function ItemActions({ entry, onAction, onShare, canEdit, canDeleteFolders }: { entry: DriveEntry; onAction: (entry: DriveEntry, action: DriveOperation) => void; onShare: (entry: DriveEntry) => void; canEdit: boolean; canDeleteFolders: boolean }) {
  const action = (name: DriveOperation) => (event: MouseEvent<HTMLButtonElement>) => {
    const details = event.currentTarget.closest("details"); if (details) details.open = false;
    onAction(entry, name);
  };
  return <details className="drive-item-menu"><summary aria-label={`Thao tác với ${entry.name}`} title="Thao tác"><MoreVertical size={17} /></summary><div className="drive-item-menu-panel" role="menu">
    {canEdit && <button type="button" role="menuitem" onClick={action("rename")}><Pencil size={15} /> Đổi tên</button>}
    {canEdit && <button type="button" role="menuitem" onClick={action("move")}><MoveRight size={15} /> Di chuyển</button>}
    <button type="button" role="menuitem" onClick={action("copy")}><Copy size={15} /> Sao chép</button>
    {entry.kind === "folder" && <button type="button" role="menuitem" onClick={(event) => { const details = event.currentTarget.closest("details"); if (details) details.open = false; onShare(entry); }}><Share2 size={15} /> Chia sẻ</button>}
    {(entry.kind === "document" ? canEdit : canDeleteFolders) && <button type="button" role="menuitem" className="danger" onClick={action("delete")}><Trash2 size={15} /> Xóa</button>}
  </div></details>;
}

export default function DriveListing({ entries, view, onViewChange, onOpenFolder, onPreviewDocument, onDownloadDocument, onAction, onShare, canEdit, canDeleteFolders, downloadingId, selectedIds, onToggleSelected, onSelectAll, showModified }: {
  entries: DriveEntry[]; view: "list" | "grid"; onViewChange: (view: "list" | "grid") => void;
  onOpenFolder: (folderId: string) => void; onPreviewDocument: (entry: DriveEntry) => void;
  onDownloadDocument: (entry: DriveEntry) => void; onAction: (entry: DriveEntry, action: DriveOperation) => void;
  onShare: (entry: DriveEntry) => void;
  canEdit: boolean; canDeleteFolders: boolean;
  downloadingId?: string | null; selectedIds: Set<string>; onToggleSelected: (entry: DriveEntry) => void;
  onSelectAll: (checked: boolean) => void; showModified: boolean;
}) {
  const allSelected = entries.length > 0 && entries.every((entry) => selectedIds.has(entry.id));
  const downloadButton = (entry: DriveEntry) => entry.kind === "document" && <button type="button" className="drive-download-button" aria-label={`Tải xuống ${entry.name}`} title={downloadingId === entry.id ? "Đang tải…" : "Tải xuống"} disabled={downloadingId === entry.id} onClick={() => onDownloadDocument(entry)}><Download size={16} /></button>;
  const checkbox = (entry: DriveEntry) => <input className="drive-select-checkbox" type="checkbox" aria-label={`Chọn ${entry.name}`} checked={selectedIds.has(entry.id)} onChange={() => onToggleSelected(entry)} />;
  const openItem = (entry: DriveEntry) => entry.kind === "folder" ? onOpenFolder(entry.id) : onPreviewDocument(entry);
  return <section className="drive-listing" aria-label="Nội dung Drive">
    <div className="drive-view-toggle" role="group" aria-label="Kiểu hiển thị"><button type="button" aria-label="Dạng danh sách" aria-pressed={view === "list"} className={view === "list" ? "selected" : ""} onClick={() => onViewChange("list")}><List size={17} /></button><button type="button" aria-label="Dạng lưới" aria-pressed={view === "grid"} className={view === "grid" ? "selected" : ""} onClick={() => onViewChange("grid")}><Grid2X2 size={17} /></button></div>
    {view === "list" ? <div className="drive-table-wrap"><table className="drive-table"><thead><tr><th scope="col"><input className="drive-select-checkbox" type="checkbox" aria-label="Chọn tất cả mục trên trang" checked={allSelected} onChange={(event) => onSelectAll(event.target.checked)} /></th><th scope="col">Tên</th><th scope="col">Loại</th><th scope="col">Kích thước</th>{showModified && <th scope="col">Ngày cập nhật</th>}<th scope="col"><span className="sr-only">Thao tác</span></th></tr></thead>
      <tbody>{entries.map((entry) => <tr key={`${entry.kind}-${entry.id}`} className={selectedIds.has(entry.id) ? "selected" : ""}><td>{checkbox(entry)}</td><td><button className={`drive-entry-name ${entry.kind === "folder" ? "drive-entry-folder" : "drive-entry-document"}`} type="button" onClick={() => openItem(entry)}>{entry.kind === "folder" ? <Folder size={19} /> : <span className="drive-file-icon"><DocumentIcon mimeType={entry.mimeType} /></span>}<span>{entry.name}</span></button></td><td>{entry.kind === "folder" ? "Thư mục" : formatMimeType(entry.mimeType)}</td><td>{entry.kind === "document" ? formatBytes(entry.size) : "—"}</td>{showModified && <td>{formatDate(entry.updatedAt)}</td>}<td><div className="drive-entry-actions">{downloadButton(entry)}<ItemActions entry={entry} onAction={onAction} onShare={onShare} canEdit={canEdit} canDeleteFolders={canDeleteFolders} /></div></td></tr>)}</tbody>
    </table></div> : <><div className="drive-grid-select-all"><label><input className="drive-select-checkbox" type="checkbox" checked={allSelected} onChange={(event) => onSelectAll(event.target.checked)} /> Chọn tất cả mục trên trang</label></div><div className="drive-grid">
      {entries.map((entry) => <article key={`${entry.kind}-${entry.id}`} className={`drive-grid-card ${entry.kind === "document" ? "drive-grid-document" : "drive-grid-folder-card"} ${selectedIds.has(entry.id) ? "selected" : ""}`}>
        {checkbox(entry)}<button type="button" className="drive-grid-preview" onClick={() => openItem(entry)}>{entry.kind === "folder" ? <FolderOpen size={22} className="drive-grid-folder-icon" /> : <span className="drive-grid-file-icon"><DocumentIcon mimeType={entry.mimeType} /></span>}<span className="drive-grid-name">{entry.name}</span></button>
        <span className="drive-grid-meta">{entry.kind === "folder" ? `Thư mục${entry.updatedAt ? ` · ${formatDate(entry.updatedAt)}` : ""}` : `${formatMimeType(entry.mimeType)} · ${formatBytes(entry.size)}`}</span>{downloadButton(entry)}<ItemActions entry={entry} onAction={onAction} onShare={onShare} canEdit={canEdit} canDeleteFolders={canDeleteFolders} />
      </article>)}
    </div></>}
  </section>;
}
