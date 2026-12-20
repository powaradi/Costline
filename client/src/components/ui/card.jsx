import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useCountUp } from '../../hooks/use-count-up';

const HEADER_BAR_STYLES = {
  accent: 'bg-accent text-on-accent border-b-[2px] border-border',
  primary: 'bg-primary text-on-primary border-b-[2px] border-border',
  plain: 'bg-surface border-b-[2px] border-border',
};

export function Card({
  title,
  headerVariant = 'plain',
  headerMeta,
  action,
  noPadding = false,
  className = '',
  children,
}) {
  return (
    <section
      className={`bg-surface border-[2px] border-border shadow-hard print-reset ${className}`}
    >
      {(title || headerMeta || action) && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-2.5 ${HEADER_BAR_STYLES[headerVariant] || HEADER_BAR_STYLES.plain}`}
        >
          {title && (
            <h2 className="font-display font-black uppercase tracking-[-0.02em] text-base">
              {title}
            </h2>
          )}
          <div className="flex items-center gap-3 shrink-0">
            {headerMeta && (
              <span className="font-mono text-[0.7rem] font-medium uppercase tracking-[0.04em] opacity-90">
                {headerMeta}
              </span>
            )}
            {action}
          </div>
        </div>
      )}
      <div className={noPadding ? '' : 'p-4'}>{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  numericValue,
  formatValue,
  caption,
  changePercent,
  tone = 'default',
  fillVariant = 'surface',
  valueColor = 'default',
  className = '',
}) {
  const animated = useCountUp(typeof numericValue === 'number' ? numericValue : 0);
  const displayValue =
    typeof numericValue === 'number' && formatValue ? formatValue(animated) : value;

  const isFilledAccent = fillVariant === 'accent';
  const surfaceClasses = isFilledAccent
    ? 'bg-accent text-on-accent'
    : 'bg-surface text-text';

  const valueTextClass = isFilledAccent
    ? 'text-on-accent'
    : valueColor === 'primary' || tone === 'primary'
      ? 'text-primary'
      : valueColor === 'danger'
        ? 'text-danger'
        : 'text-text';

  const isIncrease = typeof changePercent === 'number' && changePercent > 0;

  return (
    <div
      className={`${surfaceClasses} border-[2px] border-border p-4 flex flex-col justify-between gap-2 print-reset ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display font-black text-[0.8125rem] uppercase tracking-[-0.01em]">
          {label}
        </span>
        {typeof changePercent === 'number' && (
          <span
            className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold px-1.5 py-0.5 border border-border ${
              isIncrease ? 'bg-danger text-on-primary' : 'bg-success text-on-primary'
            }`}
          >
            {isIncrease ? (
              <ArrowUpRight
                className="h-3.5 w-3.5"
                strokeWidth={2}
                strokeLinecap="square"
                strokeLinejoin="miter"
                aria-hidden="true"
              />
            ) : (
              <ArrowDownRight
                className="h-3.5 w-3.5"
                strokeWidth={2}
                strokeLinecap="square"
                strokeLinejoin="miter"
                aria-hidden="true"
              />
            )}
            {Math.abs(changePercent).toFixed(1)}%
          </span>
        )}
      </div>
      <div className={`mono-num text-[2rem] xl:text-[2.25rem] leading-none font-medium tracking-tight break-all ${valueTextClass}`}>
        {displayValue}
      </div>
      {caption && (
        <p className={`font-mono text-xs ${isFilledAccent ? 'text-on-accent/90' : 'text-text/80'}`}>
          {caption}
        </p>
      )}
    </div>
  );
}
