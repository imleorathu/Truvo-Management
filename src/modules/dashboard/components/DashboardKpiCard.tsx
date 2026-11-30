"use client";

import { useId, useState } from "react";
import { cn } from "@/utils";
import type { KpiCardMetric } from "../types/dashboard.types";

function Sparkline({
  values,
  selected,
  attention,
}: {
  values: number[];
  selected: boolean;
  attention: boolean;
}) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const w = 56;
  const h = 20;
  const step = w / (values.length - 1);
  const pts = values
    .map((v, idx) => {
      const x = (idx * step).toFixed(1);
      const y = (h - 2 - (v / max) * (h - 4)).toFixed(1);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
        className={cn(
          selected || attention ? "text-brand" : "text-muted/60"
        )}
      />
    </svg>
  );
}

export function DashboardKpiCard({
  metric,
  selected,
  onSelect,
  className,
}: {
  metric: KpiCardMetric;
  selected: boolean;
  onSelect: () => void;
  className?: string;
}) {
  const [tipOpen, setTipOpen] = useState(false);
  const tipId = useId();
  const isAttention = metric.deltaState === "attention";

  return (
    <div className={cn("relative p-1.5", className)}>
      <button
        type="button"
        aria-pressed={selected}
        aria-describedby={tipOpen ? tipId : undefined}
        title={metric.tooltip}
        onClick={onSelect}
        onMouseEnter={() => setTipOpen(true)}
        onMouseLeave={() => setTipOpen(false)}
        onFocus={() => setTipOpen(true)}
        onBlur={() => setTipOpen(false)}
        className={cn(
          "flex w-full flex-col justify-between rounded-[10px] px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45",
          selected
            ? "bg-brand/[.06] ring-1 ring-inset ring-brand/25"
            : "bg-transparent hover:bg-surface-muted/75"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "truncate text-[13px]",
              selected ? "font-medium text-ink" : "text-secondary"
            )}
          >
            {metric.label}
          </span>
          {isAttention && (
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
              aria-label="Needs attention"
            />
          )}
        </div>

        <div className="mt-2 flex items-end justify-between gap-2">
          <span
            className={cn(
              "font-sans text-[28px] font-medium leading-none tracking-[-0.03em] tabular-nums sm:text-[30px]",
              selected || isAttention ? "text-ink" : "text-ink/90"
            )}
          >
            {metric.valueDisplay}
          </span>
          <Sparkline
            values={metric.sparkline}
            selected={selected}
            attention={isAttention}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span
            className={cn(
              "truncate font-mono text-[11px] tabular-nums",
              isAttention
                ? "font-medium text-brand-ink dark:text-brand"
                : "text-muted"
            )}
          >
            {metric.baseline}
          </span>
          {metric.isEstimate && (
            <span className="font-mono text-[10px] text-muted">est.</span>
          )}
        </div>
      </button>

      {tipOpen && (
        <div
          id={tipId}
          role="tooltip"
          className="pointer-events-none absolute left-2 top-full z-30 mt-1.5 w-60 rounded-[8px] bg-tooltip px-3 py-2 text-[12px] leading-4 text-tooltip-ink shadow-elevated"
        >
          {metric.tooltip}
        </div>
      )}
    </div>
  );
}
