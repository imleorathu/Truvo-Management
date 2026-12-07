"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Inbox } from "lucide-react";
import { Card, StatusPill } from "@/components/ui";
import {
  TaskAssigneesGroup,
  resolveTaskAssigneeIds,
  type TaskAssigneeItem,
} from "@/components/shared";
import { formatDateInTz } from "@/utils";
import type {
  DashboardMemberRow,
  DashboardTaskRow,
} from "../types/dashboard.types";

export function MyWorkSummaryWidget({
  tasks,
  projectMap,
  members = [],
  todayIso,
}: {
  tasks: DashboardTaskRow[];
  projectMap: Record<string, string>;
  members?: DashboardMemberRow[];
  todayIso: string;
}) {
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

  const isMyDone = (t: DashboardTaskRow) =>
    typeof t.my_assignment_completed === "boolean"
      ? t.my_assignment_completed
      : t.status === "completed";
  const pending = tasks.filter((t) => !isMyDone(t));
  const overdue = pending.filter((t) => t.due_date && t.due_date < todayIso);
  const completed = tasks.filter((t) => isMyDone(t));

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Inbox size={15} className="text-brand" />
          <h2 className="text-[14px] font-medium text-ink">My Works & Assigned Tasks</h2>
        </div>
        <Link
          href="/my-work"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline"
        >
          Open My Work <ArrowUpRight size={13} />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 border-b border-line p-4 text-center">
        <div className="rounded-[8px] bg-surface-muted/60 py-2.5">
          <div className="font-mono text-[18px] font-medium text-ink">
            {pending.length}
          </div>
          <div className="text-[11px] text-muted">Pending</div>
        </div>
        <div className="rounded-[8px] bg-surface-muted/60 py-2.5">
          <div className="font-mono text-[18px] font-medium text-brand">
            {overdue.length}
          </div>
          <div className="text-[11px] text-muted">Overdue</div>
        </div>
        <div className="rounded-[8px] bg-surface-muted/60 py-2.5">
          <div className="font-mono text-[18px] font-medium text-ink">
            {completed.length}
          </div>
          <div className="text-[11px] text-muted">Completed</div>
        </div>
      </div>

      <div className="divide-y divide-line">
        {pending.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-5 py-8 text-[13px] text-muted">
            <CheckCircle2 size={15} className="text-brand" />
            All assigned tasks are completed.
          </div>
        ) : (
          pending.slice(0, 5).map((task) => {
            const assignees: TaskAssigneeItem[] = resolveTaskAssigneeIds(task).map(
              (uid) =>
                memberById.get(uid) ?? {
                  id: uid,
                  name: "Assigned",
                  avatarUrl: null,
                },
            );
            return (
              <Link
                key={task.id}
                href="/my-work"
                className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/50"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-ink">
                    {task.title}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                    <span>
                      {projectMap[task.project_id] ?? "Project"} · Due{" "}
                      {task.due_date ? formatDateInTz(task.due_date) : "TBD"}
                    </span>
                    {assignees.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <TaskAssigneesGroup
                          assignees={assignees}
                          size="xs"
                          maxVisible={4}
                          showNames="compact"
                        />
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusPill value={task.priority} />
                  <StatusPill value={task.status} />
                </div>
              </Link>
            );
          })
        )}
      </div>
    </Card>
  );
}
