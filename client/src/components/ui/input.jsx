import { forwardRef } from 'react';
import { Field } from './field';

export const Input = forwardRef(function Input(
  { label, id, error, hint, required, className = '', wrapperClassName = '', ...props },
  ref
) {
  const inputControl = (a11yProps = {}) => (
    <input
      ref={ref}
      id={a11yProps.id || id}
      required={required}
      aria-invalid={a11yProps['aria-invalid'] ?? (error ? 'true' : undefined)}
      aria-describedby={a11yProps['aria-describedby']}
      className={[
        'min-h-[44px] w-full bg-surface-2 px-3 py-2 font-body text-base text-text border-[2px] transition-colors duration-150',
        'placeholder:text-text/50 placeholder:italic',
        'disabled:opacity-55 disabled:cursor-not-allowed',
        error ? 'border-danger' : 'border-border',
        className,
      ].join(' ')}
      {...props}
    />
  );

  if (!label && !error && !hint) {
    return inputControl();
  }

  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} required={required} className={wrapperClassName}>
      {inputControl}
    </Field>
  );
});
