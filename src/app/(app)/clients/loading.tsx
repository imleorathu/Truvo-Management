export default function ClientsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading clients">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-[8px] bg-surface-muted" />
          <div className="h-4 w-72 max-w-full rounded-[6px] bg-surface-muted/70" />
        </div>
        <div className="h-9 w-28 rounded-[8px] bg-surface-muted" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-9 w-80 max-w-full rounded-xl bg-surface-muted" />
        <div className="h-9 w-56 rounded-xl bg-surface-muted" />
      </div>
      <div className="rounded-[14px] border border-line bg-surface p-5 space-y-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 w-full rounded-[8px] bg-surface-muted/60" />
        ))}
      </div>
    </div>
  );
}
