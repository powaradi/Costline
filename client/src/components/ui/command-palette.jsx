import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

function fuzzyMatch(query, text) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const target = text.toLowerCase();
  if (target.includes(q)) return true;

  let qi = 0;
  for (let ti = 0; ti < target.length && qi < q.length; ti += 1) {
    if (target[ti] === q[qi]) qi += 1;
  }
  return qi === q.length;
}

export function CommandPalette({ open, onClose, commands = [] }) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const filtered = useMemo(
    () =>
      commands.filter((cmd) =>
        fuzzyMatch(query, `${cmd.label} ${cmd.group || ''} ${cmd.keywords || ''}`)
      ),
    [commands, query]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setQuery('');
      setActiveIndex(0);
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeItem = (item) => {
    if (!item) return;
    onClose();
    item.onSelect?.();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filtered.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      executeItem(filtered[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto mt-[10vh] w-[calc(100%-2rem)] max-w-xl"
    >
      <div
        className="bg-surface border-[3px] border-border shadow-hard-lg flex flex-col"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-start justify-between gap-3 bg-accent text-on-accent border-b-[2px] border-border px-4 py-3">
          <div>
            <p className="font-mono text-[0.7rem] font-medium uppercase tracking-[0.04em]">
              WORKSPACE SEARCH / CTRL K
            </p>
            <h1 className="font-display font-black uppercase tracking-[-0.02em] text-xl">
              COMMAND PALETTE
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center bg-surface text-text border-[2px] border-border shadow-hard-sm hover:bg-surface-2 cursor-pointer"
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

        <div className="p-3 flex flex-col gap-2.5">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search or run a command..."
            aria-label="Search pages and actions"
            className="min-h-[44px] w-full bg-surface-2 border-[2px] border-border px-3 font-mono text-sm text-text placeholder:text-text/60 focus:outline-none"
          />

          <p className="font-mono text-[0.7rem] font-semibold uppercase tracking-[0.04em] text-primary">
            QUICK JUMP
          </p>

          <ul
            role="listbox"
            aria-label="Command results"
            className="max-h-72 overflow-y-auto flex flex-col gap-1.5"
          >
            {filtered.length === 0 ? (
              <li className="px-4 py-6 text-center font-body italic text-sm text-text/75">
                No matching pages or actions found.
              </li>
            ) : (
              filtered.map((cmd, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li
                    key={cmd.id}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeItem(cmd)}
                    className={`min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2 cursor-pointer border border-border/30 ${
                      isSelected
                        ? 'bg-accent text-on-accent border-[2px] border-border font-semibold'
                        : idx % 2 === 1
                          ? 'bg-surface-2 text-text'
                          : 'bg-surface text-text'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {cmd.icon}
                      <span className="font-display font-black text-sm truncate">{cmd.label}</span>
                    </div>
                    <span className="font-mono text-xs shrink-0">
                      {isSelected ? '↵' : '→'}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </div>
    </dialog>
  );
}
