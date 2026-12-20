import { AlertTriangle } from 'lucide-react';
import { useId } from 'react';

export function Field({ label, htmlFor, error, hint, required = false, className = '', children }) {
  const generatedId = useId();
  const inputId = htmlFor || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="font-mono text-[0.8125rem] font-semibold uppercase tracking-[0.04em] text-text"
        >
          {label}
          {required && (
            <span className="ml-1 text-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {hint && !error && (
        <p id={hintId} className="font-body italic text-sm text-text/80">
          {hint}
        </p>
      )}
      {typeof children === 'function'
        ? children({
            id: inputId,
            'aria-invalid': error ? 'true' : undefined,
            'aria-describedby': error ? errorId : hint ? hintId : undefined,
          })
        : children}
      {error && (
        <p
          id={errorId}
          role="alert"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-danger"
        >
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0"
            strokeWidth={2}
            strokeLinecap="square"
            strokeLinejoin="miter"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
