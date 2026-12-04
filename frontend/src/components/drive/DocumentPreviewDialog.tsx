import { useEffect, useState } from "react";
import { Archive, Download, File, FileImage, FileSpreadsheet, FileText, LoaderCircle } from "lucide-react";
import { Dialog } from "../ui/Dialog";
import { downloadDocument, fetchPreview, getDocumentActionError, getDocument, type DocumentDetails } from "../../services/documents";
import type { DriveEntry } from "../../services/drive";

function FileTypeIcon({ mimeType }: { mimeType?: string }) {
  const subtype = mimeType?.split("/")[1] ?? "";
  if (mimeType?.startsWith("image/")) return <FileImage size={30} />;
  if (subtype.includes("sheet") || subtype.includes("excel") || mimeType === "text/csv") return <FileSpreadsheet size={30} />;
  if (subtype.includes("zip")) return <Archive size={30} />;
  if (mimeType === "application/pdf" || mimeType?.startsWith("text/") || subtype.includes("word") || subtype.includes("document")) return <FileText size={30} />;
  return <File size={30} />;
}

function formatSize(size?: number) {
  if (size === undefined || !Number.isFinite(size)) return "";
  if (size < 1024) return `${size} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = size; let index = -1;
  do { value /= 1024; index += 1; } while (value >= 1024 && index < units.length - 1);
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}

export default function DocumentPreviewDialog({ document: entry, onClose }: { document: DriveEntry | null; onClose: () => void }) {
  const [details, setDetails] = useState<DocumentDetails | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const mimeType = details?.mimeType ?? entry?.mimeType;
  const supported = mimeType === "application/pdf" || Boolean(mimeType?.startsWith("image/"));

  useEffect(() => {
    if (!entry) return;
    let active = true;
    let objectUrl = "";
    setDetails(null); setPreviewUrl(""); setError(""); setDownloadError(""); setImageFailed(false);
    setLoading(true);
    (async () => {
      let actualMime = entry.mimeType;
      try {
        const value = await getDocument(entry.id);
        if (!active) return;
        setDetails(value);
        actualMime = value.mimeType ?? actualMime;
      } catch { /* Fall back to the metadata already present in the Drive listing. */ }
      if (!active) return;
      const isPreviewable = actualMime === "application/pdf" || Boolean(actualMime?.startsWith("image/"));
      if (!isPreviewable) { setLoading(false); return; }
      try {
        const { blob } = await fetchPreview(entry.id);
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      } catch (cause) {
        if (active) setError(getDocumentActionError(cause, "preview"));
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [entry?.id]);

  const handleDownload = async () => {
    if (!entry || downloading) return;
    setDownloading(true); setDownloadError("");
    try { await downloadDocument(entry.id, details?.name ?? entry.name); }
    catch (cause) { setDownloadError(getDocumentActionError(cause, "download")); }
    finally { setDownloading(false); }
  };

  return <Dialog className="document-preview-dialog" open={Boolean(entry)} title={details?.name ?? entry?.name ?? "Xem trước tệp"} description={mimeType ?? "Tệp"} onClose={onClose}>
    {entry && <div className="document-preview">
      {supported ? loading ? <div className="document-preview-state" role="status"><LoaderCircle className="spin" size={25} /> Đang tải xem trước…</div>
        : error ? <div className="document-preview-state document-preview-error" role="alert"><FileText size={28} /><p>{error}</p></div>
        : mimeType === "application/pdf" ? previewUrl ? <iframe className="document-preview-pdf" src={previewUrl} title={`Xem trước ${details?.name ?? entry.name}`} /> : null
          : previewUrl && !imageFailed ? <div className="document-preview-image-wrap"><img className="document-preview-image" src={previewUrl} alt={details?.name ?? entry.name} onError={() => setImageFailed(true)} /></div>
            : <div className="document-preview-state document-preview-error" role="alert"><FileImage size={28} /><p>Không thể hiển thị ảnh này.</p></div>
        : <div className="document-preview-unsupported"><FileTypeIcon mimeType={mimeType} /><div><strong>{details?.name ?? entry.name}</strong><span>{mimeType ?? "Không rõ loại tệp"}{details?.size !== undefined ? ` · ${formatSize(details.size)}` : entry.size !== undefined ? ` · ${formatSize(entry.size)}` : ""}</span></div><p>Tệp này chưa được hỗ trợ xem trước.</p></div>}
      {downloadError && <p className="document-preview-download-error" role="alert">{downloadError}</p>}
      <div className="document-preview-footer"><span>{supported && !error ? formatSize(details?.size ?? entry.size) : ""}</span><button type="button" className="button button-primary" onClick={handleDownload} disabled={downloading}><Download size={16} />{downloading ? "Đang tải…" : "Tải xuống"}</button></div>
    </div>}
  </Dialog>;
}
