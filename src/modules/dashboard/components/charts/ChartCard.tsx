"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3 } from "lucide-react";
import { Card } from "@/components/ui";
import { cn } from "@/utils";

/**
 * TRUVO Studio Chart Palette — strictly anchored to TRUVO brand tokens
 * (#FA3002 brand orange, #080808 carbon, studio neutrals, and accessible status accents).
 */
export const TRUVO_CHART_COLORS = {
  brand: "#FA3002",
  brandSoft: "rgba(250, 48, 2, 0.16)",
  ink: "rgb(var(--text-primary))",
  secondary: "rgb(var(--text-secondary))",
  muted: "rgb(var(--text-muted))",
  grid: "rgb(var(--border-line))",
  emerald: "#16A34A",
  amber: "#D97706",
  slate: "#52524E",
  zinc: "#8C8C87",
} as const;

export function ChartCard({
  title,
  description,
  badge,
  action,
  viewAllHref,
  viewAllLabel = "View all",
  isLoading,
  isEmpty,
  emptyTitle = "No analytics data yet",
  emptyDescription = "Data will appear automatically as workspace activity is recorded.",
  className,
  children,
}: {
  title: string;
  description?: string;
  badge?: ReactNode;
  action?: ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col overflow-hidden p-5 transition-colors",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-medium tracking-[-0.01em] text-ink">
              {title}
            </h2>
            {badge}
          </div>
          {description && (
            <p className="mt-0.5 text-[12px] text-muted">{description}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {action}
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="inline-flex items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[12px] font-medium text-secondary transition-colors hover:bg-surface-muted hover:text-ink"
            >
              {viewAllLabel}
              <ArrowUpRight size={13} strokeWidth={1.6} />
            </Link>
          )}
        </div>
      </div>

      <div
        className="mt-4 flex-1"
        role="region"
        aria-label={title}
      >
        {isLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label={`Loading ${title}`}
            className="flex h-[240px] flex-col justify-end gap-2 rounded-[10px] bg-surface-muted/40 p-4 animate-pulse"
          >
            <div className="flex items-end gap-2 h-36">
              {[42, 68, 54, 82, 61, 74, 48, 88].map((h, idx) => (
                <div
                  key={idx}
                  style={{ height: `${h}%` }}
                  className="flex-1 rounded-t bg-surface-muted"
                />
              ))}
            </div>
            <div className="h-3 w-full rounded bg-surface-muted/70" />
          </div>
        ) : isEmpty ? (
          <div className="flex h-[240px] flex-col items-center justify-center rounded-[10px] border border-dashed border-line bg-surface-muted/25 px-4 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-muted">
              <BarChart3 size={18} strokeWidth={1.5} />
            </div>
            <p className="mt-3 text-[13px] font-medium text-ink">{emptyTitle}</p>
            <p className="mt-1 max-w-xs text-[12px] text-muted">
              {emptyDescription}
            </p>
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  );
}
