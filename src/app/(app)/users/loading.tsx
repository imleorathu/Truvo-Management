export default function UsersLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading users">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-[8px] bg-surface-muted" />
          <div className="h-4 w-80 max-w-full rounded-[6px] bg-surface-muted/70" />
        </div>
        <div className="h-9 w-36 rounded-[8px] bg-surface-muted" />
      </div>

      <div className="rounded-[14px] border border-line bg-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="h-9 w-64 rounded-[8px] bg-surface-muted" />
          <div className="h-9 w-28 rounded-[8px] bg-surface-muted/70" />
        </div>
        <div className="divide-y divide-line">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-surface-muted" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-36 rounded bg-surface-muted" />
                  <div className="h-3 w-48 rounded bg-surface-muted/60" />
                </div>
              </div>
              <div className="h-6 w-24 rounded-full bg-surface-muted/70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
