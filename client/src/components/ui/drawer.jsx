import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

export function Drawer({
  open,
  onClose,
  eyebrow = 'COST LEDGER / ENTRY',
  title,
  children,
  footer,
}) {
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

  const isOutsideDrawer = (event) => {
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
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDrawer(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsideDrawer(e)) {
          onClose?.();
        }
        pressedOutsideRef.current = false;
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-full w-full max-w-[480px]"
    >
      <div className="animate-drawer-in h-full w-full bg-surface border-l-[3px] border-border shadow-hard-lg flex flex-col">
        <div className="flex items-start justify-between gap-3 bg-accent text-on-accent border-b-[3px] border-border px-5 py-4">
          <div>
            {eyebrow && (
              <p className="font-mono text-[0.7rem] font-medium uppercase tracking-[0.04em]">
                {eyebrow}
              </p>
            )}
            <h1
              id={titleId}
              className="font-display font-black uppercase tracking-[-0.02em] text-2xl leading-tight mt-0.5"
            >
              {title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center bg-surface text-text border-[2px] border-border shadow-hard-sm hover:bg-surface-2 cursor-pointer shrink-0"
          >
            <X
              className="h-4 w-4"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-between gap-3 border-t-[2px] border-border bg-surface px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
