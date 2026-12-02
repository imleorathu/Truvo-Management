"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { Card, StatusPill } from "@/components/ui";
import {
  TaskAssigneesGroup,
  resolveTaskAssigneeIds,
  type TaskAssigneeItem,
} from "@/components/shared";
import { updateTaskStatus } from "@/lib/actions";
import { cn } from "@/utils";
import type {
  DashboardMemberRow,
  DashboardTaskRow,
  TaskMonitorTab,
} from "../types/dashboard.types";

const TASK_TABS: { key: TaskMonitorTab; label: string }[] = [
  { key: "overdue", label: "Overdue" },
  { key: "due_today", label: "Due today" },
  { key: "my_tasks", label: "My tasks" },
  { key: "in_progress", label: "In progress" },
  { key: "blocked", label: "Blocked" },
  { key: "completed", label: "Completed" },
];

const QUICK_STATUSES = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "internal_review", label: "Internal review" },
  { value: "blocked", label: "Blocked" },
  { value: "completed", label: "Completed" },
];

export function TaskMonitoringPanel({
  buckets,
  activeTab,
  onTabChange,
  projectMap,
  memberMap,
  members = [],
  isSample,
}: {
  buckets: Record<TaskMonitorTab, DashboardTaskRow[]>;
  activeTab: TaskMonitorTab;
  onTabChange: (tab: TaskMonitorTab) => void;
  projectMap: Record<string, string>;
  memberMap: Record<string, string>;
  members?: DashboardMemberRow[];
  isSample?: boolean;
}) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const rows = buckets[activeTab] ?? [];

  const memberById = useMemo(
    () =>
      new Map(
        members.map((m) => [
          m.user_id,
          { id: m.user_id, name: m.full_name, avatarUrl: m.avatar_url ?? null },
        ]),
      ),
    [members],
  );

  async function handleQuickStatus(taskId: string, nextStatus: string) {
    if (isSample) {
      toast.info("Sample mode is read-only.");
      return;
    }
    setUpdatingId(taskId);
    try {
      await updateTaskStatus(taskId, nextStatus);
      toast.success(`Status updated to ${nextStatus.replaceAll("_", " ")}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <ListChecks size={16} strokeWidth={1.6} className="text-secondary" />
          <h2 className="text-[15px] font-medium text-ink">Task monitoring</h2>
        </div>
        <Link
          href="/tasks"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-secondary hover:text-ink"
        >
          Board <ArrowUpRight size={13} strokeWidth={1.6} />
        </Link>
      </div>

      {/* Responsive wrapping segmented control — zero horizontal scroll on mobile */}
      <div className="border-b border-line bg-surface-muted/40 px-4 py-2.5">
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
          {TASK_TABS.map((t) => {
            const count = (buckets[t.key] ?? []).length;
            const active = activeTab === t.key;
            const alert = (t.key === "overdue" || t.key === "blocked") && count > 0;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={active}
                onClick={() => onTabChange(t.key)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[7px] px-2 py-1.5 text-[12px] font-medium transition-colors",
                  active
                    ? "bg-surface text-ink shadow-soft ring-1 ring-inset ring-brand/25"
                    : "text-secondary hover:bg-surface/70 hover:text-ink"
                )}
              >
                <span className="truncate">{t.label}</span>
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    alert ? "text-brand-ink dark:text-brand" : "text-muted"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
          <div className="text-[14px] font-medium text-ink">No tasks in this view</div>
          <Link
            href="/tasks?new=1"
            className="mt-2 text-[12px] font-medium text-brand-ink hover:underline dark:text-brand"
          >
            New task
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-line">
          {rows.slice(0, 7).map((t) => (
            <div
              key={t.id}
              className="flex flex-col gap-2 px-5 py-3 transition-colors hover:bg-surface-muted/50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link
                    href="/tasks"
                    className="truncate text-[14px] font-medium text-ink hover:text-brand-ink dark:hover:text-brand"
                  >
                    {t.title}
                  </Link>
                  <StatusPill value={t.priority} />
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                  <span className="truncate">
                    {projectMap[t.project_id] ?? "Project"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <TaskAssigneesGroup
                    assignees={resolveTaskAssigneeIds(t).map((uid): TaskAssigneeItem => {
                      const info = memberById.get(uid);
                      return info ?? {
                        id: uid,
                        name: memberMap[uid] ?? "Assigned",
                        avatarUrl: null,
                      };
                    })}
                    size="xs"
                    maxVisible={4}
                    showNames="compact"
                  />
                  <span aria-hidden="true">·</span>
                  <span
                    className={cn(
                      "font-mono text-[11px] tabular-nums",
                      activeTab === "overdue" && "text-brand-ink dark:text-brand"
                    )}
                  >
                    {t.due_date ?? "No date"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label={`Change status for ${t.title}`}
                  value={t.status}
                  disabled={updatingId === t.id}
                  onChange={(e) => handleQuickStatus(t.id, e.target.value)}
                  className="h-8 rounded-[7px] border border-line bg-surface px-2 text-[12px] text-ink outline-none focus:border-brand disabled:opacity-50"
                >
                  {QUICK_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                  {!QUICK_STATUSES.some((s) => s.value === t.status) && (
                    <option value={t.status}>{t.status.replaceAll("_", " ")}</option>
                  )}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
