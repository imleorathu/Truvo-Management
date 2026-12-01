export default function SettingsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading settings">
      <div className="space-y-2">
        <div className="h-7 w-36 rounded-[8px] bg-surface-muted" />
        <div className="h-4 w-72 rounded-[6px] bg-surface-muted/70" />
      </div>

      <div className="flex gap-2">
        {[0, 1, 2].map((tab) => (
          <div key={tab} className="h-9 w-28 rounded-[8px] bg-surface-muted" />
        ))}
      </div>

      <div className="rounded-[14px] border border-line bg-surface p-6 space-y-4">
        <div className="h-5 w-44 rounded bg-surface-muted" />
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((field) => (
            <div key={field} className="space-y-2">
              <div className="h-3.5 w-28 rounded bg-surface-muted/70" />
              <div className="h-10 w-full rounded-[8px] bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
