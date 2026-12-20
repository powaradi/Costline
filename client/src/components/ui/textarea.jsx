import { forwardRef } from 'react';
import { Field } from './field';

export const Textarea = forwardRef(function Textarea(
  { label, id, error, hint, required, rows = 3, className = '', wrapperClassName = '', ...props },
  ref
) {
  const control = (a11yProps = {}) => (
    <textarea
      ref={ref}
      id={a11yProps.id || id}
      rows={rows}
      required={required}
      aria-invalid={a11yProps['aria-invalid'] ?? (error ? 'true' : undefined)}
      aria-describedby={a11yProps['aria-describedby']}
      className={[
        'w-full bg-surface-2 px-3 py-2 font-body text-base text-text border-[2px] transition-colors duration-150',
        'placeholder:text-text/50 placeholder:italic',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        error ? 'border-danger' : 'border-border',
        className,
      ].join(' ')}
      {...props}
    />
  );

  if (!label && !error && !hint) {
    return control();
  }

  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} required={required} className={wrapperClassName}>
      {control}
    </Field>
  );
});
