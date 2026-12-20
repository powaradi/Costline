const BADGE_STYLES = {
  // Providers
  AWS: 'bg-accent text-on-accent',
  GCP: 'bg-primary text-on-primary',
  Azure: 'bg-surface-2 text-text',
  Other: 'bg-surface text-text',
  // Environments
  prod: 'bg-danger text-on-primary',
  staging: 'bg-accent text-on-accent',
  dev: 'bg-success text-on-primary',
  // Severity
  warning: 'bg-accent text-on-accent',
  critical: 'bg-danger text-on-primary',
  // Statuses
  active: 'bg-success text-on-primary',
  ok: 'bg-success text-on-primary',
  over: 'bg-danger text-on-primary',
  open: 'bg-accent text-on-accent',
  in_progress: 'bg-primary text-on-primary',
  done: 'bg-success text-on-primary',
  acknowledged: 'bg-surface-2 text-text',
  admin: 'bg-primary text-on-primary',
  member: 'bg-surface-2 text-text',
};

const LABEL_OVERRIDES = {
  in_progress: 'IN PROGRESS',
  ok: 'OK',
};

export function Badge({ value, variant: _variant, label, className = '' }) {
  const style = BADGE_STYLES[value] || 'bg-surface-2 text-text';
  const text = label || LABEL_OVERRIDES[value] || String(value || '').toUpperCase();

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 border-[2px] border-border font-mono text-[0.75rem] font-semibold uppercase tracking-[0.04em] leading-tight whitespace-nowrap ${style} ${className}`}
    >
      {text}
    </span>
  );
}
