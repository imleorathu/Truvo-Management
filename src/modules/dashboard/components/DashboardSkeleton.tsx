export function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-5" role="status" aria-busy="true" aria-label="Loading dashboard">
      {/* Header skeleton */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-36 rounded-[6px] bg-surface-muted" />
          <div className="h-4 w-64 rounded-[6px] bg-surface-muted" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-[8px] bg-surface-muted" />
          <div className="h-9 w-9 rounded-[8px] bg-surface-muted" />
          <div className="h-9 w-24 rounded-[8px] bg-surface-muted" />
          <div className="h-9 w-32 rounded-[8px] bg-surface-muted" />
        </div>
      </div>

      {/* Unified 6-KPI Strip skeleton */}
      <div className="studio-card grid grid-cols-2 divide-y divide-line rounded-[12px] sm:grid-cols-3 xl:grid-cols-6 xl:divide-x xl:divide-y-0">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2.5 p-4">
            <div className="h-3.5 w-20 rounded bg-surface-muted" />
            <div className="h-7 w-14 rounded bg-surface-muted" />
            <div className="h-3 w-16 rounded bg-surface-muted" />
          </div>
        ))}
      </div>

      {/* Primary Monitor Grid (Attention + Project Health) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="studio-card h-[340px] rounded-[12px] p-5 lg:col-span-7">
          <div className="h-4 w-36 rounded bg-surface-muted" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-11 rounded-[8px] bg-surface-muted" />
            ))}
          </div>
        </div>
        <div className="studio-card h-[340px] rounded-[12px] p-5 lg:col-span-5">
          <div className="h-4 w-32 rounded bg-surface-muted" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-14 rounded-[8px] bg-surface-muted" />
            ))}
          </div>
        </div>
      </div>

      {/* Trend & Tasks */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="studio-card h-[280px] rounded-[12px] p-5 lg:col-span-6" />
        <div className="studio-card h-[280px] rounded-[12px] p-5 lg:col-span-6" />
      </div>
    </div>
  );
}
