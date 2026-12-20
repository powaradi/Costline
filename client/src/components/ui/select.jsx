import { forwardRef } from 'react';
import { Field } from './field';

export const Select = forwardRef(function Select(
  {
    label,
    id,
    error,
    hint,
    required,
    options = [],
    placeholder,
    className = '',
    wrapperClassName = '',
    children,
    ...props
  },
  ref
) {
  const selectControl = (a11yProps = {}) => (
    <select
      ref={ref}
      id={a11yProps.id || id}
      required={required}
      aria-invalid={a11yProps['aria-invalid'] ?? (error ? 'true' : undefined)}
      aria-describedby={a11yProps['aria-describedby']}
      className={[
        'min-h-[44px] w-full bg-surface-2 px-3 py-2 font-mono text-sm text-text border-[2px] transition-colors duration-150',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        error ? 'border-danger' : 'border-border',
        className,
      ].join(' ')}
      {...props}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
      {children}
    </select>
  );

  if (!label && !error && !hint) {
    return selectControl();
  }

  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} required={required} className={wrapperClassName}>
      {selectControl}
    </Field>
  );
});
