interface ProgressBarProps {
  percent?: number;
  indeterminate?: boolean;
  label: string;
  valueText?: string;
  startMeta?: string;
  endMeta?: string;
}

export function ProgressBar({
  percent = 0,
  indeterminate = false,
  label,
  valueText,
  startMeta,
  endMeta,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div className="progress-block">
      <div className="progress-header">
        <span className="progress-label">{label}</span>
        {!indeterminate && (
          <span className="progress-percent" dir="ltr">
            {valueText ?? `${clamped}%`}
          </span>
        )}
      </div>

      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : clamped}
      >
        {indeterminate ? (
          <div className="progress-fill-indeterminate" />
        ) : (
          <div className="progress-fill" style={{ width: `${clamped}%` }} />
        )}
      </div>

      {(startMeta || endMeta) && (
        <div className="progress-meta">
          {startMeta && <span>{startMeta}</span>}
          {endMeta && <span>{endMeta}</span>}
        </div>
      )}
    </div>
  );
}
