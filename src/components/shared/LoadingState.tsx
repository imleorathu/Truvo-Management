import { Loader2 } from "lucide-react";

export function LoadingState({ label = "Loading workspace" }: { label?: string }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-[13px] text-secondary">
      <Loader2 size={18} strokeWidth={1.5} className="animate-spin text-muted" />
      <span>{label}</span>
    </div>
  );
}
