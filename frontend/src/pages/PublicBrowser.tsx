import { useEffect, useState } from "react";
import { Download, File, FileImage, FileText, FolderOpen, Home, LoaderCircle, RefreshCw } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import PublicPreviewDialog from "../components/sharing/PublicPreviewDialog";
import { getPublicDownloadUrl, getPublicError, getPublicFolderContents, type PublicDriveEntry, type PublicFolderContents } from "../services/publicDrive";
import "./PublicBrowser.css";

interface PublicPathItem { id: string; name: string; }
export default function PublicBrowser() {
  const { token = "", folderId } = useParams();
  const location = useLocation(); const navigate = useNavigate();
  const path = (location.state as { publicPath?: PublicPathItem[] } | null)?.publicPath ?? [];
  const [data, setData] = useState<PublicFolderContents | null>(null);
  const [rootName, setRootName] = useState("Public folder");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [preview, setPreview] = useState<PublicDriveEntry | null>(null);
  const [downloadingId, setDownloadingId] = useState("");
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setDownloadError("");
    Promise.all([
      getPublicFolderContents(token, folderId),
      folderId ? getPublicFolderContents(token) : Promise.resolve(null),
    ]).then(([contents, root]) => {
      if (!active) return;
      setData(contents);
      if (root) setRootName(root.folder.name); else setRootName(contents.folder.name);
    }).catch((cause: unknown) => { if (active) setError(getPublicError(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, folderId, refreshKey]);

  const download = async (entry: PublicDriveEntry) => {
    if (downloadingId) return;
    setDownloadingId(entry.id); setDownloadError("");
    try {
      // Fetch a fresh public presigned URL for every click; never send JWT to it.
      const result = await getPublicDownloadUrl(token, entry.id);
      const anchor = document.createElement("a"); anchor.href = result.url; anchor.target = "_blank"; anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
    } catch (cause) { setDownloadError(`${entry.name}: ${getPublicError(cause)}`); }
    finally { setDownloadingId(""); }
  };
  const openFolder = (entry: PublicDriveEntry) => {
    if (entry.itemType !== "FOLDER") return;
    if (entry.itemUrl !== `folders/${entry.id}`) {
      setDownloadError("Backend không cung cấp itemUrl hợp lệ cho folder con này.");
      return;
    }
    const nextPath = `folders/${entry.id}`;
    const ancestors = folderId ? [...path, { id: data?.folder.id ?? "", name: data?.folder.name ?? rootName }] : path;
    navigate(`/public/${encodeURIComponent(token)}/${nextPath}`, { state: { publicPath: ancestors } });
  };

  return <main className="public-browser">
    <header className="public-header"><Link to={`/public/${encodeURIComponent(token)}`} className="public-brand"><span><FolderOpen size={20} /></span><strong>Spring Mini Drive</strong></Link><span className="public-badge">Public link · chỉ xem</span></header>
    <div className="public-main">
      <nav className="public-breadcrumbs" aria-label="Đường dẫn public folder"><Link to={`/public/${encodeURIComponent(token)}`} state={{ publicPath: [] }}><Home size={15} /> {rootName}</Link>{path.map((item) => <span key={item.id}><span aria-hidden="true">/</span><Link to={`/public/${encodeURIComponent(token)}/folders/${item.id}`} state={{ publicPath: path.slice(0, path.indexOf(item)) }}>{item.name}</Link></span>)}{data && <span className="public-current">/ {data.folder.name}</span>}</nav>
      {loading ? <div className="public-state" role="status"><LoaderCircle className="spin" size={25} /> Đang tải nội dung…</div>
        : error ? <div className="public-state public-error" role="alert"><FileText size={28} /><h1>Không mở được liên kết</h1><p>{error}</p><button type="button" className="button button-outline" onClick={() => setRefreshKey((value) => value + 1)}><RefreshCw size={15} /> Thử lại</button></div>
          : <><div className="public-heading"><div><h1>{data?.folder.name}</h1><p>{data?.totalElements ?? 0} mục · Public link cho phép xem và tải</p></div>{folderId && <button type="button" className="button button-outline" onClick={() => navigate(-1)}>Quay lại</button>}</div>
            {downloadError && <p className="public-download-error" role="alert">{downloadError}</p>}
            {!data?.items.length ? <div className="public-state"><FolderOpen size={28} /><h2>Folder này đang trống</h2></div> : <div className="public-table-wrap"><table className="public-table"><thead><tr><th>Tên</th><th>Loại</th><th>Kích thước</th><th><span className="sr-only">Thao tác</span></th></tr></thead><tbody>{data.items.map((entry) => {
              const isFolder = entry.itemType === "FOLDER"; const isPreviewable = entry.mimeType === "application/pdf" || Boolean(entry.mimeType?.startsWith("image/"));
              return <tr key={`${entry.itemType}-${entry.id}`}><td><div className="public-name">{isFolder ? <FolderOpen size={18} /> : entry.mimeType?.startsWith("image/") ? <FileImage size={18} /> : entry.mimeType === "application/pdf" ? <FileText size={18} /> : <File size={18} />}{isFolder ? <button type="button" onClick={() => openFolder(entry)}>{entry.name}</button> : isPreviewable ? <button type="button" onClick={() => setPreview(entry)}>{entry.name}</button> : <span>{entry.name}</span>}</div></td><td>{isFolder ? "Folder" : entry.mimeType ?? "File"}</td><td>{entry.size === undefined || entry.size === null ? "—" : `${entry.size.toLocaleString("vi-VN")} byte`}</td><td className="public-actions">{!isFolder && <><button type="button" className="public-action-button" disabled={downloadingId === entry.id} aria-label={`Tải ${entry.name}`} onClick={() => void download(entry)}><Download size={16} /></button><button type="button" className="public-action-button" aria-label={`Preview ${entry.name}`} onClick={() => setPreview(entry)} title={isPreviewable ? "Preview" : "Chưa hỗ trợ preview"}><FileText size={16} /></button></>}</td></tr>;
            })}</tbody></table></div>}
          </>}
    </div>
    <footer className="public-footer">Truy cập bằng public token. Các file sẽ được cấp presigned URL riêng khi tải.</footer>
    <PublicPreviewDialog entry={preview} token={token} folderId={folderId} onClose={() => setPreview(null)} onDownload={(entry) => void download(entry)} />
  </main>;
}
