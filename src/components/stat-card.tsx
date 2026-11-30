import type { LucideIcon } from "lucide-react";
import { cn } from "@/components/ui";

/**
 * Unslop StatCard: numbers only. A sentence-case label, a crisp tabular figure,
 * and a comparison/context note. No decorative icon tiles or mini-charts.
 * The `accent` card carries TRUVO's signature 20px vermilion registration underline.
 */
export function StatCard({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: string | number;
  detail?: string;
  icon?: LucideIcon;
  accent?: boolean;
}) {
  return (
    <div className="studio-card flex flex-col justify-between rounded-[14px] p-5">
      <div className="text-[13px] font-normal text-secondary">{label}</div>
      <div className="mt-3">
        <div
          className={cn(
            "tabular-nums text-[30px] font-medium leading-none tracking-[-0.02em] text-ink"
          )}
        >
          {value}
        </div>
        {accent && (
          <div className="mt-2 h-[2px] w-5 bg-brand" aria-hidden />
        )}
      </div>
      {detail ? (
        <div className="mt-3 font-mono text-[12px] leading-4 text-muted">
          {detail}
        </div>
      ) : null}
    </div>
  );
}
