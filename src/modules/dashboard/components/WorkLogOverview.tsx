"use client";

import Link from "next/link";
import { ArrowUpRight, Timer } from "lucide-react";
import { Card } from "@/components/ui";
import { formatMinutes } from "@/utils";
import type { WorkLogOverviewData } from "../types/dashboard.types";

export function WorkLogOverview({ data }: { data: WorkLogOverviewData }) {
  const billablePct =
    data.totalMinutes > 0
      ? Math.round((data.billableMinutes / data.totalMinutes) * 100)
      : 0;
  const maxDayMin = Math.max(60, ...data.dailySeries.map((d) => d.minutes));

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Timer size={16} strokeWidth={1.6} className="text-secondary" />
          <h2 className="text-[15px] font-medium text-ink">Work logs</h2>
          <span className="font-mono text-[12px] tabular-nums text-secondary">
            {formatMinutes(data.totalMinutes)}
          </span>
        </div>
        <Link
          href="/work-logs"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-secondary hover:text-ink"
        >
          Timesheet <ArrowUpRight size={13} strokeWidth={1.6} />
        </Link>
      </div>

      <div className="space-y-4 p-5">
        {/* Segmented part-to-whole bar: Billable vs Non-billable */}
        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
            <span className="text-ink">
              Billable {formatMinutes(data.billableMinutes)} ({billablePct}%)
            </span>
            <span className="text-muted">
              Internal {formatMinutes(data.nonBillableMinutes)}
            </span>
          </div>
          <div className="flex h-2 overflow-hidden rounded-full bg-surface-muted">
            {data.totalMinutes > 0 && (
              <>
                <div
                  className="h-full bg-brand"
                  style={{ width: `${billablePct}%` }}
                />
                <div
                  className="h-full bg-ink/45"
                  style={{ width: `${100 - billablePct}%` }}
                />
              </>
            )}
          </div>
        </div>

        {/* Zero-based 7-day cadence bars */}
        <div className="grid grid-cols-7 gap-2 pt-1">
          {data.dailySeries.map((day) => {
            const pct =
              day.minutes > 0
                ? Math.max(8, Math.round((day.minutes / maxDayMin) * 100))
                : 0;
            return (
              <div
                key={day.iso}
                title={`${day.iso}: ${formatMinutes(day.minutes)}`}
                className="flex flex-col items-center gap-1.5"
              >
                <div className="flex h-16 w-full items-end rounded-[6px] bg-surface-muted/70 p-1">
                  <div
                    className="w-full rounded-[3px] bg-ink/75"
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-muted">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Top contributors */}
        <div className="border-t border-line pt-3">
          <div className="mb-2 text-[12px] text-muted">Top contributors</div>
          {data.contributors.length === 0 ? (
            <div className="text-[12px] text-muted">No hours logged in range</div>
          ) : (
            <div className="space-y-2">
              {data.contributors.slice(0, 4).map((c) => (
                <div
                  key={c.userId}
                  className="flex items-center justify-between text-[13px]"
                >
                  <span className="truncate text-ink">{c.fullName}</span>
                  <span className="shrink-0 font-mono text-[12px] tabular-nums text-secondary">
                    {formatMinutes(c.minutes)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
