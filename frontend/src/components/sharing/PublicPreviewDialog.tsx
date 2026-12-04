import { useEffect, useState } from "react";
import { Download, File, FileImage, FileText, LoaderCircle } from "lucide-react";
import { Dialog } from "../ui/Dialog";
import { getStorageBlob, isExpiredStorageUrl } from "../../services/documents";
import { getPublicFolderContents, type PublicDriveEntry } from "../../services/publicDrive";

export default function PublicPreviewDialog({ entry, token, folderId, onClose, onDownload }: {
  entry: PublicDriveEntry | null; token: string; folderId?: string;
  onClose: () => void; onDownload: (entry: PublicDriveEntry) => void;
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failedImage, setFailedImage] = useState(false);
  const mimeType = entry?.mimeType ?? "";
  const supported = mimeType === "application/pdf" || mimeType.startsWith("image/");
  useEffect(() => {
    if (!entry || !supported) return;
    let active = true; let objectUrl = "";
    setUrl(""); setError(""); setLoading(true); setFailedImage(false);
    (async () => {
      if (!entry.previewUrl) throw new Error("Backend không cung cấp preview URL cho tệp này.");
      try {
        const blob = await getStorageBlob(entry.previewUrl);
        if (!active) return;
        objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
      } catch (cause) {
        if (!(await isExpiredStorageUrl(cause))) throw cause;
        const latest = await getPublicFolderContents(token, folderId);
        const refreshed = latest.items.find((item) => item.itemType === "DOCUMENT" && item.id === entry.id)?.previewUrl;
        if (!refreshed) throw new Error("Không lấy được preview URL mới từ Backend.");
        const blob = await getStorageBlob(refreshed);
        if (!active) return;
        objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
      }
    })().catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Không tải được nội dung preview public."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [entry?.id, entry?.previewUrl, supported, token, folderId]);

  return <Dialog className="public-preview-dialog" open={Boolean(entry)} title={entry?.name ?? "Preview"} description={mimeType || "Tệp public"} onClose={onClose}>
    {entry && <div className="public-preview-content">{supported ? loading ? <div className="public-preview-state" role="status"><LoaderCircle className="spin" size={24} /> Đang tải preview…</div>
      : error ? <div className="public-preview-state public-preview-error" role="alert"><FileText size={26} /><p>{error}</p></div>
        : mimeType === "application/pdf" ? url && <iframe className="public-preview-pdf" src={url} title={`Xem ${entry.name}`} />
          : url && !failedImage ? <div className="public-preview-image-wrap"><img src={url} alt={entry.name} onError={() => setFailedImage(true)} /></div>
            : <div className="public-preview-state public-preview-error" role="alert"><FileImage size={26} /><p>Không thể hiển thị ảnh này.</p></div>
      : <div className="public-preview-unsupported"><File size={30} /><strong>{entry.name}</strong><p>Định dạng này chưa được hỗ trợ xem trước bằng public link.</p></div>}
      <div className="public-preview-footer"><span>{entry.size !== undefined && entry.size !== null ? `${entry.size.toLocaleString("vi-VN")} byte` : ""}</span><button type="button" className="button button-primary" onClick={() => onDownload(entry)}><Download size={16} /> Tải xuống</button></div>
    </div>}
  </Dialog>;
}
