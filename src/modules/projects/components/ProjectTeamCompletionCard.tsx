"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Users } from "lucide-react";
import { Card, StatusPill, UserAvatar } from "@/components/ui";
import { cn, formatDateInTz } from "@/utils";
import type { ProjectTeamCompletionOverview } from "../types/project.types";

const STATUS_BADGE: Record<
  "completed" | "in_progress" | "not_started" | "unassigned",
  { label: string; className: string }
> = {
  completed: {
    label: "Completed",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  in_progress: {
    label: "In Progress",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  not_started: {
    label: "Not Started",
    className: "bg-surface-muted text-secondary",
  },
  unassigned: {
    label: "Unassigned",
    className: "bg-surface-muted/60 text-muted",
  },
};

export function ProjectTeamCompletionCard({
  overview,
  showMembersList = true,
}: {
  overview: ProjectTeamCompletionOverview;
  showMembersList?: boolean;
}) {
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-brand" />
          <h3 className="text-[14px] font-medium text-ink">
            Team Completion Overview
          </h3>
        </div>
        {overview.overdueTasks > 0 && (
          <span className="rounded-full bg-brand/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-brand">
            {overview.overdueTasks} overdue task
            {overview.overdueTasks === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-3 border-b border-line p-5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-[10px] bg-surface-muted/60 p-3">
          <div className="font-mono text-[18px] font-medium text-ink">
            {overview.totalProjectMembers}
          </div>
          <div className="text-[11px] text-muted">Project members</div>
        </div>
        <div className="rounded-[10px] bg-surface-muted/60 p-3">
          <div className="font-mono text-[18px] font-medium text-ink">
            {overview.membersWithWork}
          </div>
          <div className="text-[11px] text-muted">With assigned work</div>
        </div>
        <div className="rounded-[10px] bg-emerald-500/[0.08] p-3">
          <div className="font-mono text-[18px] font-medium text-emerald-700 dark:text-emerald-300">
            {overview.completedMembers}
          </div>
          <div className="text-[11px] text-muted">Members completed</div>
        </div>
        <div className="rounded-[10px] bg-amber-500/[0.08] p-3">
          <div className="font-mono text-[18px] font-medium text-amber-700 dark:text-amber-300">
            {overview.inProgressMembers}
          </div>
          <div className="text-[11px] text-muted">In progress</div>
        </div>
        <div className="rounded-[10px] bg-surface-muted/60 p-3">
          <div className="font-mono text-[18px] font-medium text-secondary">
            {overview.notStartedMembers}
          </div>
          <div className="text-[11px] text-muted">Not started</div>
        </div>
        <div className="rounded-[10px] bg-surface-muted/40 p-3">
          <div className="font-mono text-[18px] font-medium text-muted">
            {overview.unassignedMembers}
          </div>
          <div className="text-[11px] text-muted">Unassigned</div>
        </div>
      </div>

      {/* Separate Progress Bars: Team Completion, Individual Assignments & Task Completion */}
      {(() => {
        const teamPct =
          overview.membersWithWork > 0
            ? Math.min(100, Math.max(0, overview.memberCompletionPct))
            : 0;
        const assignmentPct =
          overview.totalAssignments > 0
            ? Math.min(
                100,
                Math.max(
                  0,
                  Math.round(
                    (overview.completedAssignments / overview.totalAssignments) *
                      100,
                  ),
                ),
              )
            : 0;
        const taskPct =
          overview.totalTasks > 0
            ? Math.min(100, Math.max(0, overview.taskCompletionPct))
            : 0;

        return (
          <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
            <div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-ink">
                  Team Completion: {overview.completedMembers} /{" "}
                  {overview.membersWithWork} members
                </span>
                <span className="font-mono font-medium text-brand">
                  {teamPct}%
                </span>
              </div>
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line/70 dark:bg-surface-muted"
                role="progressbar"
                aria-valuenow={teamPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Team completion"
              >
                <div
                  className="h-full rounded-full bg-brand transition-all duration-500 ease-in-out"
                  style={{ width: `${teamPct}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-muted">
                Members who completed all assigned tasks
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-ink">
                  Individual assignments completed:{" "}
                  {overview.completedAssignments} / {overview.totalAssignments}
                </span>
                <span className="font-mono font-medium text-brand">
                  {overview.totalAssignments > 0 ? `${assignmentPct}%` : "0%"}
                </span>
              </div>
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line/70 dark:bg-surface-muted"
                role="progressbar"
                aria-valuenow={assignmentPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Individual assignment completion"
              >
                <div
                  className="h-full rounded-full bg-brand transition-all duration-500 ease-in-out"
                  style={{ width: `${assignmentPct}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-muted">
                {overview.totalAssignments > 0
                  ? `${overview.completedAssignments} / ${overview.totalAssignments} (${assignmentPct}%) across assigned members`
                  : "No active task assignments yet"}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-ink">
                  Tasks Completed: {overview.completedTasks} /{" "}
                  {overview.totalTasks}
                </span>
                <span className="font-mono font-medium text-ink">
                  {taskPct}%
                </span>
              </div>
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line/70 dark:bg-surface-muted"
                role="progressbar"
                aria-valuenow={taskPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Tasks completed"
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500 ease-in-out"
                  style={{ width: `${taskPct}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-muted">
                In progress: {overview.inProgressTasks} · Pending:{" "}
                {overview.pendingTasks}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Individual Member Progress Breakdown */}
      {showMembersList && (
        <div className="divide-y divide-line">
          {overview.members.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-muted">
              No members assigned to this project yet.
            </div>
          ) : (
            overview.members.map((m) => {
              const expanded = expandedUserId === m.userId;
              const badge = STATUS_BADGE[m.status];
              return (
                <div key={m.userId} className="px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedUserId(expanded ? null : m.userId)
                    }
                    className="flex w-full flex-col gap-2 text-left sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {m.assignedTasks > 0 ? (
                        expanded ? (
                          <ChevronDown size={14} className="shrink-0 text-muted" />
                        ) : (
                          <ChevronRight size={14} className="shrink-0 text-muted" />
                        )
                      ) : (
                        <span className="w-[14px] shrink-0" />
                      )}
                      <UserAvatar
                        userId={m.userId}
                        src={m.avatarUrl}
                        name={m.fullName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-ink">
                            {m.fullName}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-medium",
                              badge.className,
                            )}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted">
                          Assigned: {m.assignedTasks} · Completed:{" "}
                          {m.completedTasks} · In progress: {m.inProgressTasks}{" "}
                          · Pending: {m.pendingTasks}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:w-48">
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-line/70 dark:bg-surface-muted"
                        role="progressbar"
                        aria-valuenow={m.completionPct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${m.fullName} assignment completion`}
                      >
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-500 ease-in-out",
                            m.status === "completed"
                              ? "bg-emerald-500"
                              : "bg-brand",
                          )}
                          style={{ width: `${m.completionPct}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono text-[12px] font-medium text-ink">
                        {m.assignedTasks > 0 ? `${m.completionPct}%` : "—"}
                      </span>
                    </div>
                  </button>

                  {expanded && m.tasks.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-[10px] border border-line bg-surface-muted/40 p-3 pl-9">
                      {m.tasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-[12px]"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-ink">
                              {task.title}
                            </span>
                            <span className="ml-2 text-[11px] text-muted">
                              Due{" "}
                              {task.due_date
                                ? formatDateInTz(task.due_date)
                                : "TBD"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <StatusPill value={task.priority} />
                            <StatusPill
                              value={
                                task.memberStatus === "completed"
                                  ? "completed"
                                  : task.memberStatus === "in_progress"
                                    ? "in_progress"
                                    : "todo"
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </Card>
  );
}
