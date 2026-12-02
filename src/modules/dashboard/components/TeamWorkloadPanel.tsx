"use client";

import Link from "next/link";
import { ArrowUpRight, Users } from "lucide-react";
import { Card, UserAvatar } from "@/components/ui";
import { cn } from "@/utils";
import type { TeamWorkloadRow } from "../types/dashboard.types";

export function TeamWorkloadPanel({
  rows,
}: {
  rows: TeamWorkloadRow[];
}) {
  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Users size={16} strokeWidth={1.6} className="text-secondary" />
          <h2 className="text-[15px] font-medium text-ink">Team workload</h2>
        </div>
        <Link
          href="/team"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-secondary hover:text-ink"
        >
          View team <ArrowUpRight size={13} strokeWidth={1.6} />
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-10 text-[13px] text-muted">
          No team members found
        </div>
      ) : (
        <div className="divide-y divide-line">
          {rows.slice(0, 7).map((m) => (
            <div
              key={m.userId}
              className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar userId={m.userId} src={m.avatarUrl} name={m.fullName} className="h-8 w-8" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[14px] font-medium text-ink">
                      {m.fullName}
                    </span>
                    {m.isOverloaded && (
                      <span className="shrink-0 rounded-[5px] bg-brand/[.10] px-1.5 py-0.5 font-mono text-[10px] font-medium text-brand-ink dark:text-brand">
                        Overload
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                    {m.departmentName && <span>{m.departmentName}</span>}
                    <span className="font-mono text-[11px] tabular-nums">
                      {m.assignedTasks} open · {m.completedTasks} done
                      {m.overdueTasks > 0 ? ` · ${m.overdueTasks} overdue` : ""}
                    </span>
                  </div>
                </div>
              </div>

              {/* Capacity readout ONLY when real capacity & estimated hours exist */}
              <div className="flex items-center gap-2.5 sm:w-40 sm:justify-end">
                {m.utilizationPct !== null && m.weeklyCapacityHours ? (
                  <>
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          m.isOverloaded ? "bg-brand" : "bg-ink/70"
                        )}
                        style={{ width: `${Math.min(100, m.utilizationPct)}%` }}
                      />
                    </div>
                    <span
                      title={`${m.estimatedOpenHours}h estimated vs ${m.weeklyCapacityHours}h weekly capacity`}
                      className={cn(
                        "w-12 text-right font-mono text-[11px] tabular-nums",
                        m.isOverloaded
                          ? "font-medium text-brand-ink dark:text-brand"
                          : "text-secondary"
                      )}
                    >
                      {m.utilizationPct}%
                    </span>
                  </>
                ) : m.weeklyCapacityHours ? (
                  <span className="font-mono text-[11px] tabular-nums text-muted">
                    {m.weeklyCapacityHours}h cap
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-muted">No cap</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
