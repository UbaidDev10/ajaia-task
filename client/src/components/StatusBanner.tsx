type Props = {
  tone?: "error" | "info";
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
};

export function StatusBanner({
  tone = "error",
  message,
  onRetry,
  onDismiss,
}: Props) {
  return (
    <div
      className={`status-banner is-${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <p>{message}</p>
      <div className="status-banner-actions">
        {onRetry ? (
          <button type="button" className="btn-text" onClick={onRetry}>
            Retry
          </button>
        ) : null}
        {onDismiss ? (
          <button type="button" className="btn-text" onClick={onDismiss}>
            Dismiss
          </button>
        ) : null}
      </div>
    </div>
  );
}
