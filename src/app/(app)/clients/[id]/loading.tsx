export default function ClientDetailLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading client details">
      <div className="h-4 w-28 rounded bg-surface-muted" />
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-[8px] bg-surface-muted" />
          <div className="h-4 w-64 rounded-[6px] bg-surface-muted/70" />
        </div>
        <div className="h-6 w-20 rounded-full bg-surface-muted" />
      </div>
      <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-surface p-2">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-8 w-24 rounded-xl bg-surface-muted/70" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
        <div className="h-96 rounded-[14px] border border-line bg-surface p-6" />
        <div className="h-96 rounded-[14px] border border-line bg-surface p-6" />
      </div>
    </div>
  );
}
