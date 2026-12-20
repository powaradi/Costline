import { useRef } from 'react';

export function Tabs({ tabs = [], activeTab, onChange, ariaLabel = 'Tabs', className = '' }) {
  const tabRefs = useRef([]);

  const handleKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      onChange(tabs[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap gap-1.5 ${className}`}
    >
      {tabs.map((tab, index) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={[
              'min-h-[40px] px-3.5 py-1.5 font-display font-black text-xs uppercase tracking-[-0.01em] border-[2px] border-border cursor-pointer transition-colors duration-150',
              isActive
                ? 'bg-accent text-on-accent'
                : 'bg-surface-2 text-text hover:bg-surface',
            ].join(' ')}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span className="ml-1.5 font-mono font-semibold">
                {String(tab.count).padStart(2, '0')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
