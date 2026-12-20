import { Button } from './button';

export function EmptyState({ title = 'Nothing recorded yet', description, actionLabel, onAction }) {
  return (
    <div className="bg-surface border-[2px] border-border shadow-hard p-8 flex flex-col items-center text-center gap-4">
      <svg
        aria-hidden="true"
        width="88"
        height="64"
        viewBox="0 0 88 64"
        className="text-text"
        fill="none"
      >
        <rect x="4" y="8" width="52" height="44" fill="var(--surface-2)" stroke="currentColor" strokeWidth="2.5" />
        <rect x="14" y="18" width="18" height="10" fill="var(--accent)" stroke="currentColor" strokeWidth="2" />
        <rect x="14" y="34" width="32" height="6" fill="var(--primary)" />
        <circle cx="66" cy="38" r="14" fill="var(--primary)" stroke="currentColor" strokeWidth="2.5" />
        <rect x="61" y="33" width="10" height="10" fill="var(--on-primary)" />
      </svg>
      <div className="max-w-md">
        <h3 className="font-display font-black uppercase tracking-[-0.02em] text-xl text-text">
          {title}
        </h3>
        {description && <p className="font-body italic text-base text-text/80 mt-1">{description}</p>}
      </div>
      {actionLabel && onAction && (
        <Button variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
