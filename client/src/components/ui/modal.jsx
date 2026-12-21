import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

export function Modal({ open, onClose, title, size = 'md', children, footer }) {
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [open]);

  const isOutsideDialog = (event) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose?.();
        }
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsideDialog(e)) {
          onClose?.();
        }
        pressedOutsideRef.current = false;
      }}
      className={`m-auto w-[calc(100%-2rem)] ${SIZE_CLASSES[size] || SIZE_CLASSES.md}`}
    >
      <div className="bg-surface border-[3px] border-border shadow-hard-lg flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between gap-3 bg-accent text-on-accent border-b-[2px] border-border px-4 py-3">
          <h1
            id={titleId}
            className="font-display font-black uppercase tracking-[-0.02em] text-lg"
          >
            {title}
          </h1>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center bg-surface text-text border-[2px] border-border hover:bg-surface-2 cursor-pointer"
            >
              <X
                className="h-4 w-4"
                strokeWidth={2}
                strokeLinecap="square"
                strokeLinejoin="miter"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-3 border-t-[2px] border-border bg-surface-2 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
