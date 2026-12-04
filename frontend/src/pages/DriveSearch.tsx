import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, FolderSearch, Search, X } from "lucide-react";
import { filterFolders, type FilterFolder } from "../services/folders";
import { filterDocuments, type FilterDocument } from "../services/documents";
import type { DriveEntry, DriveSortField } from "../services/drive";
import DriveSearchResults from "../components/drive/DriveSearchResults";
import DocumentPreviewDialog from "../components/drive/DocumentPreviewDialog";
import { getDriveErrorMessage } from "../services/drive";

type SearchRow = DriveEntry & { source: "folders" | "documents" };
const pageSizes = [10, 25, 50];
const sortFields: DriveSortField[] = ["name", "updatedAt", "createdAt", "id"];
const mimeFilters = ["", "application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp", "text/plain", "text/csv", "application/zip"];

export default function DriveSearch() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const term = params.get("q")?.trim() ?? "";
  const mimeType = params.get("mimeType") ?? "";
  const sortBy = sortFields.includes(params.get("sortBy") as DriveSortField) ? params.get("sortBy") as DriveSortField : "updatedAt";
  const sortDir = params.get("sortDir") === "asc" ? "asc" : "desc";
  const pageNo = Math.max(0, Number(params.get("pageNo")) || 0);
  const pageSizeParam = Number(params.get("pageSize"));
  const pageSize = pageSizes.includes(pageSizeParam) ? pageSizeParam : 10;
  const [rows, setRows] = useState<SearchRow[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ folders?: string; documents?: string }>({});
  const [preview, setPreview] = useState<DriveEntry | null>(null);

  useEffect(() => {
    if (!term) { setRows([]); setTotalElements(0); setTotalPages(0); setErrors({}); setLoading(false); return; }
    const controller = new AbortController();
    let active = true;
    setLoading(true); setErrors({});
    Promise.allSettled([
      filterFolders({ name: term, pageNo, pageSize, sortBy, sortDir }, controller.signal),
      filterDocuments({ name: term, mimeType: mimeType || undefined, pageNo, pageSize, sortBy, sortDir }, controller.signal),
    ]).then(([folderResult, documentResult]) => {
      if (!active) return;
      const nextErrors: { folders?: string; documents?: string } = {};
      let folders: FilterFolder[] = [];
      let documents: FilterDocument[] = [];
      let folderCount = 0, documentCount = 0, pages = 0;
      if (folderResult.status === "fulfilled") { folders = mimeType ? [] : folderResult.value.content; folderCount = mimeType ? 0 : folderResult.value.totalElements; pages = Math.max(pages, mimeType ? 0 : folderResult.value.totalPages); }
      else nextErrors.folders = getDriveErrorMessage(folderResult.reason);
      if (documentResult.status === "fulfilled") { documents = documentResult.value.content; documentCount = documentResult.value.totalElements; pages = Math.max(pages, documentResult.value.totalPages); }
      else nextErrors.documents = getDriveErrorMessage(documentResult.reason);
      const combined: SearchRow[] = [
        ...folders.map((folder) => ({ id: folder.id, name: folder.name, kind: "folder" as const, ownerId: folder.ownerId, createdAt: folder.createdAt, updatedAt: folder.updatedAt, source: "folders" as const })),
        ...documents.map((document) => ({ id: document.id, name: document.name, kind: "document" as const, size: document.size, mimeType: document.mimeType, folderId: document.folderId, createdAt: document.createdAt, updatedAt: document.updatedAt, source: "documents" as const })),
      ];
      combined.sort((a, b) => {
        const av = sortBy === "id" ? a.id : sortBy === "name" ? a.name : sortBy === "createdAt" ? a.createdAt : a.updatedAt;
        const bv = sortBy === "id" ? b.id : sortBy === "name" ? b.name : sortBy === "createdAt" ? b.createdAt : b.updatedAt;
        const result = (av ?? "").localeCompare(bv ?? "", undefined, { sensitivity: "base", numeric: true });
        return (sortDir === "asc" ? result : -result) || a.name.localeCompare(b.name);
      });
      setRows(combined); setTotalElements(folderCount + documentCount); setTotalPages(pages); setErrors(nextErrors);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [term, mimeType, pageNo, pageSize, sortBy, sortDir]);

  const update = (values: Record<string, string>, resetPage = true) => setParams((current) => {
    const next = new URLSearchParams(current);
    Object.entries(values).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    if (resetPage) next.set("pageNo", "0");
    return next;
  });
  const clearFilters = () => setParams({ q: term });
  const showingFailures = Boolean(errors.documents || errors.folders);

  return <section className="page-content search-page">
    <div className="drive-page-heading"><div><span className="drive-eyebrow">Tìm trong My Drive</span><h1>Kết quả tìm kiếm</h1><p className="search-scope-note">Chỉ tìm tài liệu và thư mục do bạn sở hữu. Không bao gồm Shared with me hoặc Public Drive.</p></div><div className="drive-page-count">{loading ? "Đang tìm…" : `${totalElements} kết quả`}</div></div>
    <div className="search-filter-toolbar">
      <label>Định dạng tài liệu <select className="select" value={mimeType} onChange={(event) => update({ mimeType: event.target.value })}>{mimeFilters.map((value) => <option key={value} value={value}>{value === "" ? "Tất cả" : value === "application/pdf" ? "PDF" : value === "application/zip" ? "ZIP" : value === "text/plain" ? "Văn bản TXT" : value === "text/csv" ? "CSV" : value.replace("image/", "").toUpperCase()}</option>)}</select></label>
      <label>Sắp xếp <select className="select" value={sortBy} onChange={(event) => update({ sortBy: event.target.value })}><option value="updatedAt">Ngày cập nhật</option><option value="name">Tên</option><option value="createdAt">Ngày tạo</option><option value="id">Mã mục</option></select></label>
      <button className="drive-sort-direction" type="button" aria-label="Đổi thứ tự sắp xếp" onClick={() => update({ sortDir: sortDir === "asc" ? "desc" : "asc" })}>{sortDir === "asc" ? <ArrowUp size={17} /> : <ArrowDown size={17} />}</button>
      <label>Số mục mỗi trang <select className="select" value={pageSize} onChange={(event) => update({ pageSize: event.target.value })}>{pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}</select></label>
      {(mimeType || sortBy !== "updatedAt" || sortDir !== "desc" || pageSize !== 10) && <button className="button button-outline" type="button" onClick={clearFilters}><X size={15} /> Xóa bộ lọc</button>}
    </div>
    {!term ? <div className="drive-state drive-empty"><div className="drive-state-icon"><Search size={23} /></div><h2>Nhập từ khóa để tìm kiếm</h2><p>Tìm theo tên trong tài liệu và thư mục My Drive của bạn.</p></div> : <>
      {errors.folders && <div className="drive-action-error" role="alert">Không thể tìm thư mục: {errors.folders}</div>}
      {errors.documents && <div className="drive-action-error" role="alert">Không thể tìm tài liệu: {errors.documents}</div>}
      {loading ? <div className="drive-loading" aria-busy="true"><div className="drive-loading-row drive-loading-heading"><span /><span /><span /></div>{Array.from({ length: 5 }, (_, index) => <div className="drive-loading-row" key={index}><span /><span /><span /></div>)}</div> : !rows.length && !showingFailures ? <div className="drive-state drive-empty"><div className="drive-state-icon"><FolderSearch size={24} /></div><h2>Không tìm thấy kết quả</h2><p>Thử từ khóa hoặc bộ lọc khác.</p></div> : rows.length > 0 && <>
        <DriveSearchResults entries={rows} onOpenFolder={(id) => navigate(`/drive/folders/${id}`)} onPreview={setPreview} />
        <div className="drive-pagination"><div className="drive-page-nav"><span>{totalElements} mục</span>{totalPages > 1 && <><span>Trang {pageNo + 1} / {totalPages}</span><button className="button button-outline" disabled={pageNo <= 0} onClick={() => update({ pageNo: String(pageNo - 1) }, false)}>Trước</button><button className="button button-outline" disabled={pageNo + 1 >= totalPages} onClick={() => update({ pageNo: String(pageNo + 1) }, false)}>Tiếp</button></>}</div></div>
      </>}
    </>}
    <DocumentPreviewDialog document={preview} onClose={() => setPreview(null)} />
  </section>;
}
