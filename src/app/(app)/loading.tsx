export default function WorkspaceRouteLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-[8px] bg-surface-muted" />
          <div className="h-4 w-80 max-w-full rounded-[6px] bg-surface-muted/70" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-[8px] bg-surface-muted" />
          <div className="h-9 w-32 rounded-[8px] bg-surface-muted" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 rounded-[14px] border border-line bg-surface p-5"
          >
            <div className="h-3.5 w-24 rounded bg-surface-muted" />
            <div className="mt-4 h-7 w-20 rounded bg-surface-muted" />
            <div className="mt-3 h-3 w-32 rounded bg-surface-muted/60" />
          </div>
        ))}
      </div>

      <div className="rounded-[14px] border border-line bg-surface p-6">
        <div className="h-4 w-40 rounded bg-surface-muted" />
        <div className="mt-5 space-y-3">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="h-11 w-full rounded-[8px] bg-surface-muted/60" />
          ))}
        </div>
      </div>
    </div>
  );
}
