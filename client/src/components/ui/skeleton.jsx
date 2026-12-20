export function Skeleton({ className = 'h-6 w-full' }) {
  return (
    <div
      aria-hidden="true"
      className={`bg-surface-2 border-[2px] border-border/30 ${className}`}
    />
  );
}

export function PageSkeleton({ rows = 5 }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading page content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-11 w-40" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
      <div className="bg-surface border-[2px] border-border shadow-hard p-4 flex flex-col gap-3">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
