"use client";

import { useId, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  TrendingDown,
  TrendingUp,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/utils";
import type { DashboardKpiKey, KpiCardMetric } from "../types/dashboard.types";

const KPI_META: Record<DashboardKpiKey, { icon: LucideIcon; href: string }> = {
  active_projects: { icon: FolderKanban, href: "/projects" },
  overdue_tasks: { icon: AlertTriangle, href: "/tasks" },
  due_today: { icon: CalendarClock, href: "/my-work" },
  attendance_today: { icon: UserCheck, href: "/attendance" },
  hours_logged: { icon: Clock, href: "/work-logs" },
  completed_tasks: { icon: CheckCircle2, href: "/tasks" },
};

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
  const w = 64;
  const h = 24;
  const step = w / (values.length - 1);
  const pts = values
    .map((v, idx) => {
      const x = (idx * step).toFixed(1);
      const y = (h - 3 - (v / max) * (h - 6)).toFixed(1);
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
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
        className={cn(
          selected || attention ? "text-brand" : "text-muted/70"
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
  const isPositive = !isAttention && metric.baseline.includes("+");
  const meta = KPI_META[metric.key];
  const Icon = meta?.icon ?? FolderKanban;

  return (
    <div
      className={cn(
        "group relative flex flex-col justify-between rounded-[14px] border bg-surface p-4 transition-all",
        selected
          ? "border-brand/45 ring-1 ring-inset ring-brand/20 shadow-sm"
          : "border-line hover:border-ink/20 hover:shadow-sm",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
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
          className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none"
        >
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border",
              isAttention || selected
                ? "border-brand/25 bg-brand/[.08] text-brand"
                : "border-line bg-surface-muted/70 text-secondary"
            )}
          >
            <Icon size={14} strokeWidth={1.6} />
          </span>
          <span
            className={cn(
              "truncate text-[12px] font-medium",
              selected ? "text-ink" : "text-secondary"
            )}
          >
            {metric.label}
          </span>
        </button>

        {meta?.href && (
          <Link
            href={meta.href}
            aria-label={`Open ${metric.label}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-muted opacity-70 transition-colors hover:bg-surface-muted hover:text-ink hover:opacity-100"
          >
            <ArrowUpRight size={13} strokeWidth={1.6} />
          </Link>
        )}
      </div>

      <button
        type="button"
        onClick={onSelect}
        className="mt-3 flex w-full items-end justify-between gap-2 text-left focus-visible:outline-none"
      >
        <span className="font-sans text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
          {metric.valueDisplay}
        </span>
        <Sparkline
          values={metric.sparkline}
          selected={selected}
          attention={isAttention}
        />
      </button>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-2.5">
        <span
          className={cn(
            "inline-flex min-w-0 items-center gap-1 truncate rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums",
            isAttention
              ? "bg-brand/[.1] font-medium text-brand-ink dark:text-brand"
              : isPositive
                ? "bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-400"
                : "bg-surface-muted/70 text-muted"
          )}
        >
          {isPositive && <TrendingUp size={11} className="shrink-0" />}
          {isAttention && <TrendingDown size={11} className="shrink-0" />}
          <span className="truncate">{metric.baseline}</span>
        </span>
        {metric.isEstimate && (
          <span className="font-mono text-[10px] text-muted">est.</span>
        )}
      </div>

      {tipOpen && (
        <div
          id={tipId}
          role="tooltip"
          className="pointer-events-none absolute left-3 top-full z-30 mt-1.5 w-60 rounded-[8px] bg-tooltip px-3 py-2 text-[12px] leading-4 text-tooltip-ink shadow-elevated"
        >
          {metric.tooltip}
        </div>
      )}
    </div>
  );
}
