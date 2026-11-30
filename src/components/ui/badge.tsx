import { cn } from "@/utils/cn";

export function StatusPill({ value }: { value?: string | boolean | null }) {
  const raw = String(value ?? "—").toLowerCase();
  const formatted = raw.replaceAll("_", " ");
  const label = formatted.charAt(0).toUpperCase() + formatted.slice(1);

  const needsAttention = [
    "urgent",
    "overdue",
    "late",
    "revision",
    "revision_requested",
    "pending_client",
    "pending_internal",
    "pending_correction",
    "client_review",
    "internal_review",
    "in_review",
    "high",
    "blocked",
    "failed",
    "error",
  ].includes(raw);

  const complete = [
    "completed",
    "approved",
    "paid",
    "active",
    "present",
    "published",
    "connected",
    "success",
    "true",
  ].includes(raw);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] border border-line bg-surface-muted/70 px-2 py-0.5 text-[12px] font-normal leading-4",
        needsAttention || complete ? "text-ink" : "text-secondary"
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full",
          needsAttention ? "bg-brand" : complete ? "bg-ink" : "bg-muted"
        )}
      />
      {label}
    </span>
  );
}

export const Badge = StatusPill;
