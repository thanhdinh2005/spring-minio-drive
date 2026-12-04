import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, FolderOpen, FolderPlus, RefreshCw } from "lucide-react";
import DriveBreadcrumbs from "../components/drive/DriveBreadcrumbs";
import DriveListing from "../components/drive/DriveListing";
import CreateFolderDialog from "../components/drive/CreateFolderDialog";
import UploadQueue from "../components/drive/UploadQueue";
import DocumentPreviewDialog from "../components/drive/DocumentPreviewDialog";
import DriveOperationDialog, { type DriveOperation } from "../components/drive/DriveOperationDialog";
import { Toast } from "../components/ui/Toast";
import ShareDialog from "../components/sharing/ShareDialog";
import type { AccountSummary } from "../services/account";
import type { PublicLink } from "../services/sharing";
import { getSharedWithMe } from "../services/sharing";
import { getDriveErrorMessage, getFolderDrivePage, getRootDrivePage, type DrivePage, type DrivePageQuery, type DriveSortField } from "../services/drive";
import { downloadDocument, getDocumentActionError } from "../services/documents";
import type { DriveEntry } from "../services/drive";
import "./DriveBrowser.css";

const sortFields: Array<{ value: DriveSortField; label: string }> = [
  { value: "updatedAt", label: "Ngày cập nhật" },
  { value: "name", label: "Tên" },
  { value: "createdAt", label: "Ngày tạo" },
  { value: "id", label: "Mã mục" },
];
const pageSizes = [10, 25, 50];

interface DriveLayoutContext {
  refreshAccount: () => Promise<boolean>;
  account?: AccountSummary | null;
}

function parseInteger(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

function readQuery(params: URLSearchParams): DrivePageQuery {
  const sortByParam = params.get("sortBy");
  const sortBy = sortFields.some((field) => field.value === sortByParam) ? sortByParam as DriveSortField : "updatedAt";
  const pageSizeParam = Number(params.get("pageSize"));
  const pageSize = pageSizes.includes(pageSizeParam) ? pageSizeParam : 10;
  return {
    pageNo: parseInteger(params.get("pageNo"), 0),
    pageSize,
    sortBy,
    sortDir: params.get("sortDir") === "asc" ? "asc" : "desc",
  };
}

function DriveLoading() {
  return <div className="drive-loading" aria-label="Đang tải Drive" aria-busy="true">
    <div className="drive-loading-row drive-loading-heading"><span /><span /><span /></div>
    {Array.from({ length: 6 }, (_, index) => <div className="drive-loading-row" key={index}><span /><span /><span /></div>)}
  </div>;
}

export default function DriveBrowser() {
  const navigate = useNavigate();
  const { refreshAccount, account } = useOutletContext<DriveLayoutContext>();
  const { folderId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readQuery(searchParams);
  const [page, setPage] = useState<DrivePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<DriveEntry | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [operation, setOperation] = useState<{ action: DriveOperation; entries: DriveEntry[] } | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; message?: string } | null>(null);
  const [shareFolder, setShareFolder] = useState<DriveEntry | null>(null);
  const [publicLinks, setPublicLinks] = useState<Record<string, PublicLink | null>>({});
  const [accessLevel, setAccessLevel] = useState<"OWNER" | "EDIT" | "VIEW" | "UNKNOWN">("UNKNOWN");
  const [accessFolderId, setAccessFolderId] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "grid">(() => localStorage.getItem("driveView") === "grid" ? "grid" : "list");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setPage(null);
    const loadPage = folderId
      ? getFolderDrivePage(folderId, query, controller.signal)
      : getRootDrivePage(query, controller.signal);

    loadPage.then((result) => {
      if (controller.signal.aborted) return;
      if (result.totalPages > 0 && query.pageNo >= result.totalPages) {
        setSearchParams((current) => {
          const next = new URLSearchParams(current);
          next.set("pageNo", String(result.totalPages - 1));
          return next;
        }, { replace: true });
        return;
      }
      setPage(result);
    }).catch((loadError: unknown) => {
      if (!controller.signal.aborted) setError(getDriveErrorMessage(loadError));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [folderId, query.pageNo, query.pageSize, query.sortBy, query.sortDir, refreshKey, setSearchParams]);

  useEffect(() => { setSelectedIds(new Set()); }, [folderId, query.pageNo, query.pageSize, query.sortBy, query.sortDir, refreshKey]);

  const pathKey = page?.path.map((item) => item.id).join(",") ?? "";
  useEffect(() => {
    let active = true;
    if (!folderId) { setAccessLevel("OWNER"); setAccessFolderId(null); return () => { active = false; }; }
    setAccessLevel("UNKNOWN"); setAccessFolderId(null);
    if (!page?.folder?.id || page.folder.id !== folderId || loading) return () => { active = false; };
    if (account?.id && page.folder.ownerId === account.id) { setAccessLevel("OWNER"); setAccessFolderId(folderId); return () => { active = false; }; }
    if (!account?.id) { setAccessFolderId(folderId); return () => { active = false; }; }
    const pathIds = new Set(pathKey.split(",").filter(Boolean));
    getSharedWithMe().then((shares) => {
      if (!active) return;
      const applicable = shares.filter((share) => pathIds.has(share.folderId));
      if (!applicable.length) { setAccessLevel("UNKNOWN"); setAccessFolderId(folderId); return; }
      setAccessLevel(applicable.some((share) => share.permissionType === "EDIT") ? "EDIT" : "VIEW");
      setAccessFolderId(folderId);
    }).catch(() => { if (active) { setAccessLevel("UNKNOWN"); setAccessFolderId(folderId); } });
    return () => { active = false; };
  }, [folderId, page?.folder?.id, page?.folder?.ownerId, pathKey, loading, account?.id]);

  const updateQuery = useCallback((updates: Partial<DrivePageQuery>, resetPage = false) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      const newQuery = { ...readQuery(current), ...updates };
      if (resetPage) newQuery.pageNo = 0;
      next.set("pageNo", String(newQuery.pageNo));
      next.set("pageSize", String(newQuery.pageSize));
      next.set("sortBy", newQuery.sortBy);
      next.set("sortDir", newQuery.sortDir);
      return next;
    });
  }, [setSearchParams]);

  const changeView = (nextView: "list" | "grid") => {
    setView(nextView);
    localStorage.setItem("driveView", nextView);
  };

  const refreshDrive = useCallback(() => setRefreshKey((key) => key + 1), []);
  const refreshDriveToFirstPage = useCallback(() => {
    if (query.pageNo > 0) updateQuery({ pageNo: 0 });
    else refreshDrive();
  }, [query.pageNo, refreshDrive, updateQuery]);
  const refreshAfterUpload = useCallback(async () => {
    refreshDriveToFirstPage();
    return refreshAccount();
  }, [refreshAccount, refreshDriveToFirstPage]);

  const handleDownload = useCallback(async (entry: DriveEntry) => {
    if (downloadingId) return;
    setDownloadingId(entry.id);
    setDownloadError("");
    try { await downloadDocument(entry.id, entry.name); }
    catch (cause) { setDownloadError(`${entry.name}: ${getDocumentActionError(cause, "download")}`); }
    finally { setDownloadingId(null); }
  }, [downloadingId]);

  const openOperation = (action: DriveOperation, selected: DriveEntry[]) => setOperation({ action, entries: selected });
  const entries = page?.entries ?? [];
  const currentSelections = entries.filter((entry) => selectedIds.has(entry.id));
  const allSelectedFolders = currentSelections.length > 0 && currentSelections.every((entry) => entry.kind === "folder");
  const canEditCurrent = !folderId || (accessFolderId === folderId && (accessLevel === "OWNER" || accessLevel === "EDIT"));
  const canDeleteSelection = accessFolderId === (folderId ?? null) && (accessLevel === "OWNER" || (accessLevel === "EDIT" && currentSelections.every((entry) => entry.kind === "document")));

  const isRoot = !folderId;
  const showModified = entries.some((entry) => Boolean(entry.updatedAt));
  const currentFolderIsValid = Boolean(folderId && page?.folder?.id === folderId && !loading && !error);
  const canCreateInCurrentLocation = (!folderId || currentFolderIsValid) && canEditCurrent;
  const totalPages = page?.totalPages ?? 0;
  const canPrevious = query.pageNo > 0;
  const canNext = !page?.last;

  return <>
  <section className="page-content drive-page">
    <div className="drive-page-heading">
      <div>
        <span className="drive-eyebrow">Không gian lưu trữ</span>
        <h1>My Drive</h1>
        <DriveBreadcrumbs path={page?.path ?? []} />
      </div>
      <div className="drive-page-count">{loading ? "Đang tải…" : page ? `${page.totalElements} mục` : ""}</div>
    </div>

    <div className="drive-toolbar">
      <div className="drive-current-folder">
        <FolderOpen size={18} />
        <strong>{isRoot ? "Thư mục của tôi" : page?.folder?.name ?? "Thư mục"}</strong>
      </div>
      <div className="drive-toolbar-controls">
        <label htmlFor="drive-sort">Sắp xếp</label>
        <select id="drive-sort" className="select drive-sort" value={query.sortBy} onChange={(event) => updateQuery({ sortBy: event.target.value as DriveSortField }, true)}>
          {sortFields.map((field) => <option key={field.value} value={field.value}>{field.label}</option>)}
        </select>
        <button className="drive-sort-direction" type="button" aria-label={query.sortDir === "asc" ? "Sắp xếp tăng dần" : "Sắp xếp giảm dần"} title={query.sortDir === "asc" ? "Tăng dần" : "Giảm dần"} onClick={() => updateQuery({ sortDir: query.sortDir === "asc" ? "desc" : "asc" }, true)}>
          {query.sortDir === "asc" ? <ArrowUp size={17} /> : <ArrowDown size={17} />}
        </button>
      </div>
      <div className="drive-toolbar-actions">
        <button type="button" className="button button-outline" disabled={!canCreateInCurrentLocation} onClick={() => setCreateFolderOpen(true)}><FolderPlus size={16} /> Tạo thư mục</button>
        <UploadQueue folderId={folderId ?? null} disabled={!currentFolderIsValid || !canEditCurrent} onUploadsComplete={refreshAfterUpload} />
      </div>
    </div>

    {loading ? <DriveLoading /> : error ? <div className="drive-state drive-error" role="alert">
      <div className="drive-state-icon"><FolderOpen size={23} /></div>
      <h2>Không tải được nội dung</h2>
      <p>{error}</p>
      <button type="button" className="button button-outline" onClick={refreshDrive}><RefreshCw size={16} /> Thử tải lại</button>
    </div> : entries.length === 0 ? <div className="drive-state drive-empty">
      <div className="drive-state-icon"><FolderOpen size={24} /></div>
      <h2>{isRoot ? "My Drive đang trống" : "Thư mục này đang trống"}</h2>
      <p>{isRoot ? "Các thư mục bạn sở hữu sẽ xuất hiện tại đây." : "Thư mục này chưa có tệp hoặc thư mục con."}</p>
    </div> : <>
      {downloadError && <div className="drive-action-error" role="alert">{downloadError}<button type="button" onClick={() => setDownloadError("")}>Đóng</button></div>}
      {(accessLevel === "VIEW" || accessLevel === "UNKNOWN") && folderId && <div className="drive-access-note" role="status">{accessLevel === "VIEW" ? "Bạn có quyền chỉ xem folder này." : "Không xác định được quyền hiệu lực qua API; thao tác thay đổi đã bị khóa."}</div>}
      {currentSelections.length > 0 && <div className="drive-selection-toolbar" role="region" aria-label="Thao tác mục đã chọn"><strong>{currentSelections.length} mục đã chọn</strong><button type="button" className="button button-outline" onClick={() => setSelectedIds(new Set())}>Bỏ chọn</button><button type="button" className="button button-outline" disabled={!canEditCurrent} onClick={() => openOperation("move", currentSelections)}>Di chuyển</button>{allSelectedFolders && <span className="drive-selection-note">Di chuyển nhiều folder dùng thao tác theo lô.</span>}<button type="button" className="button button-danger" disabled={!canDeleteSelection} onClick={() => openOperation("delete", currentSelections)}>Xóa đã chọn</button></div>}
      <DriveListing entries={entries} view={view} onViewChange={changeView} onOpenFolder={(id) => navigate(`/drive/folders/${id}`)} onPreviewDocument={setPreviewDocument} onDownloadDocument={handleDownload} onAction={(entry, action) => { if (action === "copy" || canEditCurrent) openOperation(action, [entry]); }} onShare={(entry) => { if (entry.kind === "folder") setShareFolder(entry); }} canEdit={canEditCurrent} canDeleteFolders={accessLevel === "OWNER"} downloadingId={downloadingId} selectedIds={selectedIds} onToggleSelected={(entry) => setSelectedIds((current) => { const next = new Set(current); if (next.has(entry.id)) next.delete(entry.id); else next.add(entry.id); return next; })} onSelectAll={(checked) => setSelectedIds((current) => { const next = new Set(current); entries.forEach((entry) => checked ? next.add(entry.id) : next.delete(entry.id)); return next; })} showModified={showModified} />
      <div className="drive-pagination">
        <div className="drive-page-size"><label htmlFor="drive-page-size">Số mục mỗi trang</label><select id="drive-page-size" className="select" value={query.pageSize} onChange={(event) => updateQuery({ pageSize: Number(event.target.value) }, true)}>{pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}</select></div>
        <div className="drive-page-nav"><span>{page?.totalElements ?? 0} mục</span>{totalPages > 1 && <><span>Trang {query.pageNo + 1} / {totalPages}</span><button type="button" className="button button-outline" disabled={!canPrevious} onClick={() => updateQuery({ pageNo: query.pageNo - 1 })}>Trước</button><button type="button" className="button button-outline" disabled={!canNext} onClick={() => updateQuery({ pageNo: query.pageNo + 1 })}>Tiếp</button></>}</div>
      </div>
    </>}
  </section>
  <CreateFolderDialog
    open={createFolderOpen}
    parentId={folderId ?? null}
    onClose={() => setCreateFolderOpen(false)}
    onCreated={refreshDriveToFirstPage}
  />
  <DocumentPreviewDialog document={previewDocument} onClose={() => setPreviewDocument(null)} />
  <DriveOperationDialog action={operation?.action ?? null} entries={operation?.entries ?? []} currentFolderId={folderId ?? null} onClose={() => setOperation(null)} onFinished={(feedback, changed) => { setOperation(null); setToast(feedback); if (changed) { setSelectedIds(new Set()); refreshDriveToFirstPage(); } }} />
  <ShareDialog open={Boolean(shareFolder)} folderId={shareFolder?.id ?? null} folderName={shareFolder?.name ?? ""} accountId={account?.id} knownLink={shareFolder ? publicLinks[shareFolder.id] : undefined} onClose={() => setShareFolder(null)} onPublicLinkChange={(id, link) => setPublicLinks((current) => ({ ...current, [id]: link }))} />
  {toast && <div className="drive-toast"><Toast variant={toast.variant} title={toast.title} message={toast.message} onDismiss={() => setToast(null)} /></div>}
  </>;
}
