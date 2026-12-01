export default function TeamLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading team directory">
      <div className="space-y-2">
        <div className="h-7 w-40 rounded-[8px] bg-surface-muted" />
        <div className="h-4 w-80 max-w-full rounded-[6px] bg-surface-muted/70" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="rounded-[14px] border border-line bg-surface p-5 space-y-4"
          >
            <div className="flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-full bg-surface-muted" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-32 rounded bg-surface-muted" />
                <div className="h-3 w-24 rounded bg-surface-muted/70" />
              </div>
            </div>
            <div className="h-3 w-full rounded bg-surface-muted/60" />
            <div className="flex gap-2">
              <div className="h-6 w-16 rounded-full bg-surface-muted/70" />
              <div className="h-6 w-20 rounded-full bg-surface-muted/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
