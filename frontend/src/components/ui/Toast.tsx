import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";

type ToastVariant = "success" | "error" | "info";

const icons = {
  success: CheckCircle2,
  error: CircleAlert,
  info: Info,
};

export function Toast({ variant = "info", title, message, onDismiss }: {
  variant?: ToastVariant;
  title: string;
  message?: string;
  onDismiss?: () => void;
}) {
  const Icon = icons[variant];
  return (
    <div className={`ui-toast ui-toast-${variant}`} role={variant === "error" ? "alert" : "status"}>
      <Icon size={19} aria-hidden="true" />
      <div className="ui-toast-copy"><strong>{title}</strong>{message && <span>{message}</span>}</div>
      {onDismiss && <button type="button" className="ui-toast-dismiss" aria-label="Đóng thông báo" onClick={onDismiss}><X size={17} /></button>}
    </div>
  );
}
