export default function ProfileLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading profile">
      <div className="space-y-2">
        <div className="h-7 w-36 rounded-[8px] bg-surface-muted" />
        <div className="h-4 w-64 rounded-[6px] bg-surface-muted/70" />
      </div>

      <div className="rounded-[14px] border border-line bg-surface p-6">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 rounded-full bg-surface-muted" />
          <div className="space-y-2">
            <div className="h-5 w-44 rounded bg-surface-muted" />
            <div className="h-3.5 w-56 rounded bg-surface-muted/70" />
          </div>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-3.5 w-24 rounded bg-surface-muted/70" />
              <div className="h-10 w-full rounded-[8px] bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
