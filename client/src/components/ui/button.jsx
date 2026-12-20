import { forwardRef } from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-primary text-on-primary border-[3px] border-border shadow-hard hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-hard-lg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
  secondary:
    'bg-accent text-on-accent border-[3px] border-border shadow-hard hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-hard-lg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
  ghost:
    'bg-surface text-text border-[2px] border-border shadow-none hover:bg-surface-2 hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[1px] active:translate-y-[1px]',
  danger:
    'bg-danger text-on-primary border-[3px] border-border shadow-hard hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-hard-lg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
};

const SIZE_CLASSES = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] px-5 py-2.5 text-sm',
  lg: 'min-h-[52px] px-7 py-3.5 text-base',
};

export function SegmentedLoader({ label = 'Loading' }) {
  return (
    <span className="inline-flex items-center gap-1" role="status" aria-label={label}>
      <span className="h-2.5 w-2 bg-current loader-block-1" />
      <span className="h-2.5 w-2 bg-current loader-block-2" />
      <span className="h-2.5 w-2 bg-current loader-block-3" />
      <span className="h-2.5 w-2 bg-current loader-block-4" />
    </span>
  );
}

export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    type = 'button',
    className = '',
    children,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center gap-2 font-display font-black uppercase tracking-[-0.02em] transition-transform duration-150 ease-out cursor-pointer select-none',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className,
      ].join(' ')}
      {...props}
    >
      {loading && <SegmentedLoader />}
      <span>{children}</span>
    </button>
  );
});
