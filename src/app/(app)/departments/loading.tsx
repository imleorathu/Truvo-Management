export default function DepartmentsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading departments">
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-[8px] bg-surface-muted" />
        <div className="h-4 w-80 max-w-full rounded-[6px] bg-surface-muted/70" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
        <div className="h-80 rounded-[14px] border border-line bg-surface p-6" />
        <div className="h-80 rounded-[14px] border border-line bg-surface p-6" />
      </div>
    </div>
  );
}
