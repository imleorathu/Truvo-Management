"use client";

import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import { Card } from "@/components/ui";
import { cn } from "@/utils";
import type {
  AttendanceCellState,
  AttendanceOverviewData,
} from "../types/dashboard.types";

const CELL_STYLES: Record<AttendanceCellState, string> = {
  present: "bg-ink/75 border-transparent",
  remote: "bg-ink/55 border-transparent",
  late: "bg-brand/45 border-brand/60",
  half_day: "bg-brand/35 border-brand/50",
  absent: "bg-brand border-brand",
  on_leave: "bg-ink/15 border-line",
  missing: "bg-transparent border-dashed border-line",
};

export function AttendanceOverview({
  data,
}: {
  data: AttendanceOverviewData;
}) {
  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Clock size={16} strokeWidth={1.6} className="text-secondary" />
          <h2 className="text-[15px] font-medium text-ink">Attendance</h2>
          {data.attendanceRatePct !== null && (
            <span className="font-mono text-[12px] tabular-nums text-secondary">
              {data.attendanceRatePct}%
            </span>
          )}
        </div>
        <Link
          href="/attendance"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-secondary hover:text-ink"
        >
          Open <ArrowUpRight size={13} strokeWidth={1.6} />
        </Link>
      </div>

      {/* Summary counts row */}
      <div className="grid grid-cols-4 divide-x divide-line border-b border-line text-center">
        <div className="px-2 py-2.5">
          <div className="font-mono text-[18px] font-medium tabular-nums text-ink">
            {data.present}
          </div>
          <div className="text-[11px] text-muted">Present</div>
        </div>
        <div className="px-2 py-2.5">
          <div
            className={cn(
              "font-mono text-[18px] font-medium tabular-nums",
              data.late > 0 ? "text-brand-ink dark:text-brand" : "text-ink"
            )}
          >
            {data.late}
          </div>
          <div className="text-[11px] text-muted">Late</div>
        </div>
        <div className="px-2 py-2.5">
          <div className="font-mono text-[18px] font-medium tabular-nums text-ink">
            {data.onLeave}
          </div>
          <div className="text-[11px] text-muted">On leave</div>
        </div>
        <div className="px-2 py-2.5">
          <div
            className={cn(
              "font-mono text-[18px] font-medium tabular-nums",
              data.absent > 0 ? "text-brand-ink dark:text-brand" : "text-ink"
            )}
          >
            {data.absent}
          </div>
          <div className="text-[11px] text-muted">Absent</div>
        </div>
      </div>

      {/* Employee x 7-Day Matrix Heatmap */}
      <div className="p-5">
        {data.rows.length === 0 ? (
          <div className="py-6 text-center text-[13px] text-muted">
            No attendance records yet
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,22px)] items-center gap-1.5 text-center sm:grid-cols-[minmax(0,1fr)_repeat(7,28px)]">
              <span className="text-left text-[11px] text-muted">Member</span>
              {data.days.map((d) => (
                <span
                  key={d.iso}
                  className="font-mono text-[10px] text-muted"
                >
                  {d.label}
                </span>
              ))}
            </div>

            {data.rows.map((row) => (
              <div
                key={row.userId}
                className="grid grid-cols-[minmax(0,1fr)_repeat(7,22px)] items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_repeat(7,28px)]"
              >
                <span className="truncate text-[13px] text-ink">
                  {row.fullName}
                </span>
                {row.cells.map((cell) => (
                  <div
                    key={cell.iso}
                    title={cell.detail}
                    aria-label={cell.detail}
                    className={cn(
                      "h-5 rounded-[4px] border sm:h-6",
                      CELL_STYLES[cell.state]
                    )}
                  />
                ))}
              </div>
            ))}

            {/* Compact legend including distinct missing-data state */}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-ink/75" />
                Present
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-brand/45" />
                Late
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-brand" />
                Absent
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] border border-dashed border-line" />
                No data
              </span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
