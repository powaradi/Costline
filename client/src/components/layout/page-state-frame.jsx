import { AlertTriangle, RefreshCw } from 'lucide-react';
import { usePageState } from '../../hooks/use-page-state';
import { Button, EmptyState, PageSkeleton } from '../ui';

export function PageStateFrame({
  eyebrow,
  title,
  subtitle,
  action,
  isEmpty = false,
  emptyTitle = 'No data in this view',
  emptyDescription = 'Add records or load demo data to populate this ledger.',
  emptyActionLabel,
  onEmptyAction,
  children,
}) {
  const { pageState, setPageState } = usePageState();

  return (
    <div className="animate-page-enter flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-1">
        <div>
          {eyebrow && (
            <p className="font-mono text-xs font-medium uppercase tracking-[0.04em] text-primary mb-1">
              {eyebrow}
            </p>
          )}
          <h1 className="page-title text-text">{title}</h1>
          {subtitle && <p className="font-body text-base text-text/80 mt-1">{subtitle}</p>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2.5 no-print">{action}</div>}
      </header>

      {pageState === 'loading' ? (
        <PageSkeleton />
      ) : pageState === 'error' ? (
        <div
          role="alert"
          className="bg-surface border-[3px] border-danger shadow-hard p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="h-6 w-6 text-danger shrink-0 mt-0.5"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-display font-black uppercase text-lg text-text">
                Failed to load data
              </h2>
              <p className="font-body text-base text-text/80">
                Simulated error state via <code>?state=error</code>. Click retry to recover.
              </p>
            </div>
          </div>
          <Button variant="primary" onClick={() => setPageState('populated')}>
            <RefreshCw
              className="h-4 w-4"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
              aria-hidden="true"
            />
            <span>Retry</span>
          </Button>
        </div>
      ) : pageState === 'empty' || isEmpty ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          actionLabel={emptyActionLabel || (pageState === 'empty' ? 'Restore data' : undefined)}
          onAction={
            onEmptyAction || (pageState === 'empty' ? () => setPageState('populated') : undefined)
          }
        />
      ) : (
        children
      )}
    </div>
  );
}
