import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Folder, LoaderCircle } from "lucide-react";
import { getFolderTree, type FolderTreeNode } from "../../services/folders";

interface Level { id?: string; name: string; }
export default function FolderPicker({ value, onChange, allowRoot, rootDisabled = false, blockedIds = [] }: {
  value?: string | null; onChange: (id: string | null) => void; allowRoot: boolean; rootDisabled?: boolean; blockedIds?: string[];
}) {
  const [path, setPath] = useState<Level[]>([]);
  const [folders, setFolders] = useState<FolderTreeNode[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const blocked = new Set(blockedIds);
  const currentId = path.at(-1)?.id;

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    getFolderTree(currentId).then((items) => { if (active) setFolders(items); })
      .catch(() => { if (active) setError("Không tải được danh sách thư mục. Hãy thử tải lại."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currentId, retry]);

  const canSelect = (folder: FolderTreeNode) => !blocked.has(folder.id) && !path.some((part) => part.id === folder.id);
  return <div className="folder-picker">
    <div className="folder-picker-location">
      {path.length > 0 && <button type="button" className="button button-outline" onClick={() => setPath((items) => items.slice(0, -1))}><ChevronLeft size={15} /> Quay lại</button>}
      <strong>{path.at(-1)?.name ?? "My Drive"}</strong>
    </div>
    {allowRoot && <button type="button" className={`folder-picker-item ${value === null ? "selected" : ""}`} onClick={() => onChange(null)} disabled={rootDisabled}><Folder size={17} /><span>My Drive (thư mục gốc)</span>{value === null && <span className="folder-picker-selected">Đích đã chọn</span>}</button>}
    {loading ? <div className="folder-picker-state"><LoaderCircle className="spin" size={18} /> Đang tải…</div> : error ? <div className="folder-picker-state folder-picker-error" role="alert">{error}<button type="button" onClick={() => setRetry((count) => count + 1)}>Thử lại</button></div>
      : folders.length === 0 ? <div className="folder-picker-state">Không có thư mục con.</div> : <div className="folder-picker-list">{folders.map((folder) => <div className={`folder-picker-item ${value === folder.id ? "selected" : ""}`} key={folder.id}>
        <Folder size={17} /><span className="folder-picker-name">{folder.name}</span>
        {value === folder.id ? <span className="folder-picker-selected">Đích đã chọn</span> : <button type="button" className="folder-picker-choose" disabled={!canSelect(folder)} onClick={() => onChange(folder.id)}>{canSelect(folder) ? "Chọn" : "Không hợp lệ"}</button>}
        {folder.hasChildren && <button type="button" className="folder-picker-open" aria-label={`Mở ${folder.name}`} onClick={() => setPath((items) => [...items, { id: folder.id, name: folder.name }])}><ChevronRight size={16} /></button>}
      </div>)}</div>}
    {value !== undefined && <p className="folder-picker-hint">{value === null ? "Đích: My Drive" : `Đã chọn thư mục đích: ${path.find((item) => item.id === value)?.name ?? "thư mục"}`}</p>}
  </div>;
}
