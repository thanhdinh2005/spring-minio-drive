export function LoadingState({ label = "Đang tải…" }: { label?: string }) {
  return <div className="ui-loading" role="status"><span className="ui-spinner" aria-hidden="true" />{label}</div>;
}
