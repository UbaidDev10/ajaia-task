type Props = {
  label: string;
  lines?: number;
};

export function LoadingBlock({ label, lines = 3 }: Props) {
  return (
    <div className="loading-block" aria-busy="true" aria-live="polite">
      <p className="loading-label">{label}</p>
      <div className="loading-skeleton" aria-hidden="true">
        {Array.from({ length: lines }, (_, index) => (
          <span
            key={index}
            className={`skeleton-line${index === 0 ? " is-wide" : ""}`}
          />
        ))}
      </div>
    </div>
  );
}
