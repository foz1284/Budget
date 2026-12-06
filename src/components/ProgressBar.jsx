export default function ProgressBar({ value, max, label, over = false }) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      className={`progress${over ? ' over' : ''}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
    >
      <div className="progress-fill" style={{ width: `${percent}%` }} />
    </div>
  );
}
