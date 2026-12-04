import { useRef, useState } from "react";
import { CheckCircle2, CircleAlert, File, Loader2, RotateCcw, Upload, XCircle } from "lucide-react";
import { ALLOWED_UPLOAD_MIME_TYPES } from "../../services/documents";
import { useUploadQueue, type UploadQueueRow } from "../../hooks/useUploadQueue";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes;
  let index = -1;
  do { value /= 1024; index += 1; } while (value >= 1024 && index < units.length - 1);
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}

function UploadRowView({ row, onRetry }: { row: UploadQueueRow; onRetry: (row: UploadQueueRow) => void }) {
  return <li className={`upload-row upload-row-${row.status}`}>
    <div className="upload-file-symbol" aria-hidden="true">
      {row.status === "success" ? <CheckCircle2 size={18} /> : row.status === "failed" ? <XCircle size={18} /> : row.status === "uploading" ? <Loader2 size={18} className={row.progress === null ? "upload-spinner" : ""} /> : <File size={18} />}
    </div>
    <div className="upload-file-info">
      <div className="upload-file-heading"><strong title={row.file.name}>{row.file.name}</strong><span>{formatBytes(row.file.size)}</span></div>
      {row.status === "uploading" ? <div className="upload-progress-line">
        <progress max={100} value={row.progress ?? undefined} aria-label={`Tiến trình upload ${row.file.name}`} />
        <span>{row.progress === null ? "Đang tải lên…" : `${row.progress}%`}</span>
      </div> : <div className="upload-status-text">{row.status === "pending" ? "Đang chờ" : row.status === "success" ? "Đã tải lên" : row.error}</div>}
    </div>
    {row.status === "failed" && row.retryable && <button type="button" className="upload-retry" aria-label={`Thử lại ${row.file.name}`} title="Thử lại" onClick={() => onRetry(row)}><RotateCcw size={16} /></button>}
    {row.status === "failed" && !row.retryable && <CircleAlert size={16} className="upload-invalid-icon" aria-label="Tệp không hợp lệ" />}
  </li>;
}

export default function UploadQueue({ folderId, disabled, onUploadsComplete }: {
  folderId: string | null;
  disabled: boolean;
  onUploadsComplete: () => Promise<boolean>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(true);
  const { rows, storageWarning, activeCount, enqueue, retry } = useUploadQueue(onUploadsComplete);

  return <div className="upload-control">
    <input
      ref={inputRef}
      className="upload-file-input"
      type="file"
      multiple
      accept={[...ALLOWED_UPLOAD_MIME_TYPES].join(",")}
      tabIndex={-1}
      aria-hidden="true"
      onChange={(event) => {
        if (!disabled && event.currentTarget.files) enqueue(event.currentTarget.files, folderId);
        event.currentTarget.value = "";
      }}
    />
    <button type="button" className="button button-primary" disabled={disabled} title={disabled ? "Mở một thư mục hợp lệ để upload tệp." : undefined} onClick={() => inputRef.current?.click()}>
      <Upload size={16} /> Upload files
    </button>
    {!folderId && <span className="upload-destination-hint">Mở một thư mục để upload.</span>}

    {rows.length > 0 && <section className="upload-queue" aria-label="Hàng đợi upload">
      <div className="upload-queue-heading">
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          <File size={17} /><strong>Upload queue</strong><span>{activeCount > 0 ? `${activeCount} đang chờ` : `${rows.length} tệp`}</span>
        </button>
      </div>
      {expanded && <>
        {storageWarning && <p className="upload-storage-warning" role="status">{storageWarning}</p>}
        <ul className="upload-queue-list">
          {rows.map((row) => <UploadRowView key={row.id} row={row} onRetry={retry} />)}
        </ul>
      </>}
    </section>}
  </div>;
}
