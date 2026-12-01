export default function TasksLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading tasks">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-32 rounded-[8px] bg-surface-muted" />
          <div className="h-4 w-72 max-w-full rounded-[6px] bg-surface-muted/70" />
        </div>
        <div className="h-9 w-28 rounded-[8px] bg-surface-muted" />
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((col) => (
          <div
            key={col}
            className="rounded-[14px] border border-line bg-surface p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-24 rounded bg-surface-muted" />
              <div className="h-5 w-7 rounded-full bg-surface-muted/70" />
            </div>
            {[0, 1, 2].map((card) => (
              <div
                key={card}
                className="rounded-[10px] border border-line bg-surface-muted/40 p-3.5 space-y-2.5"
              >
                <div className="h-4 w-5/6 rounded bg-surface-muted" />
                <div className="h-3 w-1/2 rounded bg-surface-muted/70" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
