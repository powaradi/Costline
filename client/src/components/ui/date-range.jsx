import { Field } from './field';

export function DateRange({
  label = 'Date Range',
  from,
  to,
  onFromChange,
  onToChange,
  error,
  disabled = false,
  className = '',
}) {
  return (
    <Field label={label} error={error} className={className}>
      {({ id }) => (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-from`} className="font-mono text-[0.7rem] uppercase text-text/75">
              From
            </label>
            <input
              id={`${id}-from`}
              type="date"
              value={from}
              disabled={disabled}
              onChange={(e) => onFromChange?.(e.target.value)}
              className={[
                'min-h-[44px] w-full bg-surface-2 px-3 py-2 font-mono text-sm text-text border-[2px]',
                'disabled:opacity-55 disabled:cursor-not-allowed',
                error ? 'border-danger' : 'border-border',
              ].join(' ')}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-to`} className="font-mono text-[0.7rem] uppercase text-text/75">
              To
            </label>
            <input
              id={`${id}-to`}
              type="date"
              value={to}
              disabled={disabled}
              onChange={(e) => onToChange?.(e.target.value)}
              className={[
                'min-h-[44px] w-full bg-surface-2 px-3 py-2 font-mono text-sm text-text border-[2px]',
                'disabled:opacity-55 disabled:cursor-not-allowed',
                error ? 'border-danger' : 'border-border',
              ].join(' ')}
            />
          </div>
        </div>
      )}
    </Field>
  );
}
