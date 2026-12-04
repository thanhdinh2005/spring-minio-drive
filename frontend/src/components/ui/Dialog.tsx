import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

interface DialogProps {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
  closeDisabled?: boolean;
  className?: string;
  onClose: () => void;
}

export function Dialog({ open, title, description, children, actions, closeDisabled = false, className = "", onClose }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`ui-dialog ${className}`.trim()}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onClose={onClose}
      onCancel={(event) => { if (closeDisabled) event.preventDefault(); }}
      onClick={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (!closeDisabled && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) onClose();
      }}
    >
      <div className="ui-dialog-heading">
        <div><h2 id={`${id}-title`}>{title}</h2>{description && <p id={`${id}-description`}>{description}</p>}</div>
        <button type="button" className="icon-button" aria-label="Đóng hộp thoại" onClick={onClose} disabled={closeDisabled}><X size={19} /></button>
      </div>
      <div className="ui-dialog-content">{children}</div>
      {actions && <div className="ui-dialog-actions">{actions}</div>}
    </dialog>
  );
}
