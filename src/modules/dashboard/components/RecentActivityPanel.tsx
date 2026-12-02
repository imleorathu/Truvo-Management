"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, ArrowUpRight, CalendarDays } from "lucide-react";
import { Card, UserAvatar } from "@/components/ui";
import { cn, formatShortDateTimeInTz } from "@/utils";
import type { DashboardActivityRow } from "../types/dashboard.types";

type DeadlineRow = {
  id: string;
  title: string;
  kind: "Project" | "Task";
  dueIso: string;
  href: string;
  status: string;
  isOverdue: boolean;
};

export function RecentActivityPanel({
  activities,
  deadlines,
}: {
  activities: DashboardActivityRow[];
  deadlines: DeadlineRow[];
}) {
  const [tab, setTab] = useState<"activity" | "deadlines">("activity");

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-pressed={tab === "activity"}
            onClick={() => setTab("activity")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[13px] font-medium transition-colors",
              tab === "activity"
                ? "bg-brand/[.08] text-ink ring-1 ring-inset ring-brand/25"
                : "text-secondary hover:bg-surface-muted hover:text-ink"
            )}
          >
            <Activity size={14} strokeWidth={1.6} />
            <span>Activity</span>
          </button>
          <button
            type="button"
            aria-pressed={tab === "deadlines"}
            onClick={() => setTab("deadlines")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[13px] font-medium transition-colors",
              tab === "deadlines"
                ? "bg-brand/[.08] text-ink ring-1 ring-inset ring-brand/25"
                : "text-secondary hover:bg-surface-muted hover:text-ink"
            )}
          >
            <CalendarDays size={14} strokeWidth={1.6} />
            <span>Deadlines</span>
            <span className="font-mono text-[11px] tabular-nums text-muted">
              {deadlines.length}
            </span>
          </button>
        </div>

        <Link
          href={tab === "activity" ? "/activity-logs" : "/calendar"}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-secondary hover:text-ink"
        >
          {tab === "activity" ? "Logs" : "Calendar"}{" "}
          <ArrowUpRight size={13} strokeWidth={1.6} />
        </Link>
      </div>

      {tab === "activity" ? (
        activities.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-5 py-10 text-[13px] text-muted">
            No recent activity recorded
          </div>
        ) : (
          <div className="divide-y divide-line">
            {activities.slice(0, 7).map((act) => {
              const formatted = formatShortDateTimeInTz(act.created_at);
              const ts = formatted === "—" ? "" : formatted.replace(",", "");
              const category = (act.entity_type ?? act.action.split(".")[0] ?? "system")
                .replaceAll("_", " ");
              return (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-ink">
                      {act.summary ?? act.action.replaceAll("_", " ")}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      <UserAvatar userId={act.actor_id ?? undefined} src={act.actor_avatar_url} name={act.actor_name} size="xs" /><span>{act.actor_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{category}</span>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                    {ts}
                  </span>
                </div>
              );
            })}
          </div>
        )
      ) : deadlines.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-10 text-[13px] text-muted">
          No upcoming deadlines
        </div>
      ) : (
        <div className="divide-y divide-line">
          {deadlines.map((d) => (
            <Link
              key={`${d.kind}-${d.id}`}
              href={d.href}
              className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/50"
            >
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-ink">
                  {d.title}
                </div>
                <div className="text-[11px] text-muted">
                  {d.kind} · {d.status.replaceAll("_", " ")}
                </div>
              </div>
              <span
                className={cn(
                  "shrink-0 font-mono text-[11px] tabular-nums",
                  d.isOverdue
                    ? "font-medium text-brand-ink dark:text-brand"
                    : "text-muted"
                )}
              >
                {d.dueIso}
              </span>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
