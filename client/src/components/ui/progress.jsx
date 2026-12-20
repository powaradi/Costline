const STATUS_FILL = {
  ok: 'bg-success',
  warning: 'bg-accent',
  over: 'bg-danger',
};

export function Progress({
  value = 0,
  status = 'ok',
  segments = 10,
  label = 'Progress',
  className = '',
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const filledCount = Math.round((clamped / 100) * segments);
  const fillClass = STATUS_FILL[status] || STATUS_FILL.ok;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(Number(value) || 0)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`flex items-center gap-1 ${className}`}
    >
      {Array.from({ length: segments }).map((_, index) => {
        const isFilled = index < filledCount;
        return (
          <span
            key={index}
            className={`h-3.5 flex-1 border-[2px] border-border ${
              isFilled ? fillClass : 'bg-surface-2'
            }`}
          />
        );
      })}
    </div>
  );
}
