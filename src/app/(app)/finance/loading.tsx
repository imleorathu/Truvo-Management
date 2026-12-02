export default function FinanceLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading finance overview">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-[8px] bg-surface-muted" />
          <div className="h-4 w-80 max-w-full rounded-[6px] bg-surface-muted/70" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-xl bg-surface-muted" />
          <div className="h-9 w-28 rounded-xl bg-surface-muted" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-[14px] border border-line bg-surface p-5" />
        ))}
      </div>
      <div className="h-72 rounded-[14px] border border-line bg-surface p-6" />
    </div>
  );
}
