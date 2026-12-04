import { useCallback, useEffect, useState } from "react";
import { FolderOpen, RefreshCw, Share2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getSharedWithMe, getSharingError, type SharedFolder } from "../services/sharing";

export default function SharedWithMe() {
  const navigate = useNavigate();
  const [folders, setFolders] = useState<SharedFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const reload = useCallback(() => setRefresh((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    getSharedWithMe().then((result) => { if (active) setFolders(result); })
      .catch((cause: unknown) => { if (active) setError(getSharingError(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  return <section className="page-content shared-page">
    <div className="welcome-section"><div><span className="drive-eyebrow">Folder được chia sẻ trực tiếp</span><h1>Shared with me</h1><p>Danh sách này chỉ gồm folder được cấp trực tiếp cho tài khoản của bạn.</p></div><button type="button" className="button button-outline" onClick={reload}><RefreshCw size={16} /> Làm mới</button></div>
    {loading ? <div className="shared-state" role="status">Đang tải danh sách…</div> : error ? <div className="shared-state shared-state-error" role="alert"><Share2 size={25} /><h2>Không tải được danh sách</h2><p>{error}</p><button type="button" className="button button-outline" onClick={reload}>Thử lại</button></div>
      : folders.length === 0 ? <div className="shared-state"><Share2 size={28} /><h2>Chưa có folder nào được chia sẻ trực tiếp</h2><p>Quyền kế thừa từ folder cha không được liệt kê trong endpoint này.</p></div>
        : <div className="shared-folder-list">{folders.map((folder) => <article className="shared-folder-card" key={folder.folderId}><span className="shared-folder-icon"><FolderOpen size={22} /></span><div className="shared-folder-copy"><strong>{folder.name}</strong><span>Chia sẻ bởi {folder.sharedBy}</span></div><span className={`shared-permission shared-permission-${folder.permissionType.toLowerCase()}`}>{folder.permissionType === "EDIT" ? "Editor" : "Viewer"}</span><button type="button" className="button button-outline" onClick={() => navigate(`/drive/folders/${folder.folderId}`)}>Mở folder</button></article>)}</div>}
  </section>;
}
