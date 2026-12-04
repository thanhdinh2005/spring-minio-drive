import { Archive, File, FileImage, FileSpreadsheet, FileText, Folder } from "lucide-react";
import type { DriveEntry } from "../../services/drive";

function icon(entry: DriveEntry) {
  if (entry.kind === "folder") return <Folder size={19} />;
  if (entry.mimeType?.startsWith("image/")) return <FileImage size={19} />;
  if (entry.mimeType?.includes("spreadsheet") || entry.mimeType?.includes("excel") || entry.mimeType === "text/csv") return <FileSpreadsheet size={19} />;
  if (entry.mimeType?.includes("zip")) return <Archive size={19} />;
  if (entry.mimeType?.startsWith("text/") || entry.mimeType === "application/pdf" || entry.mimeType?.includes("word")) return <FileText size={19} />;
  return <File size={19} />;
}
function size(bytes?: number) { if (bytes === undefined) return ""; if (bytes < 1024) return `${bytes} B`; return `${(bytes / 1024 / 1024).toFixed(1)} MB`; }

export default function DriveSearchResults({ entries, onOpenFolder, onPreview }: { entries: DriveEntry[]; onOpenFolder: (id: string) => void; onPreview: (entry: DriveEntry) => void }) {
  return <div className="drive-table-wrap"><table className="drive-table search-results-table"><thead><tr><th>Loại</th><th>Tên</th><th>Định dạng / kích thước</th><th>Ngày cập nhật</th></tr></thead><tbody>{entries.map((entry) => <tr key={`${entry.kind}-${entry.id}`}><td><span className={`search-result-icon ${entry.kind}`}>{icon(entry)}</span></td><td><button className={`drive-entry-name ${entry.kind === "folder" ? "drive-entry-folder" : "drive-entry-document"}`} onClick={() => entry.kind === "folder" ? onOpenFolder(entry.id) : onPreview(entry)}>{entry.name}</button></td><td>{entry.kind === "folder" ? "Thư mục" : `${entry.mimeType ?? "Tài liệu"}${size(entry.size) ? ` · ${size(entry.size)}` : ""}`}</td><td>{entry.updatedAt ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(new Date(entry.updatedAt)) : "—"}</td></tr>)}</tbody></table></div>;
}
