import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export function Table({
  caption,
  columns = [],
  data = [],
  rowKey = (row) => row.id,
  sortKey,
  sortDir = 'desc',
  onSort,
  onRowClick,
  footer,
  className = '',
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption || 'Data table'}
      className={`w-full overflow-x-auto border-[2px] border-border bg-surface shadow-hard print-reset ${className}`}
    >
      <table className="responsive-ledger-table w-full border-collapse text-left">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="sticky top-0 z-10 bg-border text-surface">
          <tr>
            {columns.map((col) => {
              const isSorted = sortKey && sortKey === col.key;
              const alignClass = col.align === 'right' ? 'text-right' : 'text-left';

              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={
                    isSorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                  className={`px-3 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.04em] whitespace-nowrap ${alignClass} ${
                    isSorted ? 'bg-primary text-on-primary' : ''
                  }`}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className={`inline-flex items-center gap-1.5 font-mono text-xs uppercase cursor-pointer ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp
                            className="h-3.5 w-3.5"
                            strokeWidth={2}
                            strokeLinecap="square"
                            strokeLinejoin="miter"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowDown
                            className="h-3.5 w-3.5"
                            strokeWidth={2}
                            strokeLinecap="square"
                            strokeLinejoin="miter"
                            aria-hidden="true"
                          />
                        )
                      ) : (
                        <ArrowUpDown
                          className="h-3.5 w-3.5 opacity-60"
                          strokeWidth={2}
                          strokeLinecap="square"
                          strokeLinejoin="miter"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {data.map((row, rowIndex) => {
            const zebraClass = rowIndex % 2 === 1 ? 'bg-surface-2/60' : 'bg-surface';
            const interactiveClass = onRowClick
              ? 'cursor-pointer hover:bg-accent/20 transition-colors duration-150'
              : '';

            return (
              <tr
                key={rowKey(row, rowIndex)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={`border-b border-border/40 ${zebraClass} ${interactiveClass}`}
              >
                {columns.map((col) => {
                  const alignClass = col.align === 'right' ? 'text-right mono-num' : 'text-left';
                  return (
                    <td
                      key={col.key}
                      data-label={col.label}
                      className={`px-3 py-2.5 text-sm text-text ${alignClass} ${col.cellClassName || ''}`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        {footer && (
          <tfoot className="bg-surface-2 border-t-[2px] border-border font-mono text-sm font-semibold">
            {footer}
          </tfoot>
        )}
      </table>
    </div>
  );
}
