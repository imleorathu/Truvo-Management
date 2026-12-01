"use client";

import Link from "next/link";
import { ArrowUpRight, CalendarClock } from "lucide-react";
import { Card, StatusPill } from "@/components/ui";
import { formatDateInTz } from "@/utils";
import type { DashboardLeaveRow } from "../types/dashboard.types";

export function LeaveSummaryWidget({
  leaves,
  memberMap,
}: {
  leaves: DashboardLeaveRow[];
  memberMap: Record<string, string>;
}) {
  const pending = leaves.filter((l) => l.status === "pending");
  const approved = leaves.filter((l) => l.status === "approved");

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <CalendarClock size={15} className="text-brand" />
          <h2 className="text-[14px] font-medium text-ink">
            Department Leave Requests
          </h2>
        </div>
        <Link
          href="/team"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline"
        >
          Manage Leave <ArrowUpRight size={13} />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 border-b border-line p-4 text-center">
        <div className="rounded-[8px] bg-surface-muted/60 py-2.5">
          <div className="font-mono text-[18px] font-medium text-brand">
            {pending.length}
          </div>
          <div className="text-[11px] text-muted">Pending Approval</div>
        </div>
        <div className="rounded-[8px] bg-surface-muted/60 py-2.5">
          <div className="font-mono text-[18px] font-medium text-ink">
            {approved.length}
          </div>
          <div className="text-[11px] text-muted">Approved</div>
        </div>
      </div>

      <div className="divide-y divide-line">
        {leaves.length === 0 ? (
          <div className="px-5 py-6 text-center text-[13px] text-muted">
            No leave requests recorded.
          </div>
        ) : (
          leaves.slice(0, 5).map((lr) => (
            <div
              key={lr.id}
              className="flex items-center justify-between gap-3 px-5 py-3 text-[13px]"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-ink">
                  {memberMap[lr.user_id] ?? "Team Member"}
                </div>
                <div className="font-mono text-[11px] text-muted">
                  {formatDateInTz(lr.start_date)} → {formatDateInTz(lr.end_date)}
                </div>
              </div>
              <StatusPill value={lr.status} />
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
