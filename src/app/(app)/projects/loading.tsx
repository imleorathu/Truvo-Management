export default function ProjectsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading projects">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-36 rounded-[8px] bg-surface-muted" />
          <div className="h-4 w-72 max-w-full rounded-[6px] bg-surface-muted/70" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-[8px] bg-surface-muted" />
          <div className="h-9 w-32 rounded-[8px] bg-surface-muted" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="rounded-[14px] border border-line bg-surface p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 flex-1">
                <div className="h-3 w-24 rounded bg-surface-muted" />
                <div className="h-5 w-48 rounded bg-surface-muted" />
              </div>
              <div className="h-6 w-16 rounded-full bg-surface-muted" />
            </div>
            <div className="h-2 w-full rounded-full bg-surface-muted/70" />
            <div className="flex items-center justify-between border-t border-line pt-3">
              <div className="h-3 w-24 rounded bg-surface-muted/60" />
              <div className="h-3 w-16 rounded bg-surface-muted/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
