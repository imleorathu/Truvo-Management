"use client";
import Link from "next/link";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { TaskAssigneesGroup } from "@/components/shared";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  FolderKanban,
  MessageSquareText,
  RotateCcw,
  Search,
  Square,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  EmptyState,
  Input,
  SlideOverSheet,
  StatusPill,
  Textarea,
} from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { cn, formatDateInTz, formatDateTimeInTz } from "@/utils";
import type {
  ChecklistCommentRecord,
  MyWorkChecklistItem,
  MyWorkTask,
} from "../types/my-work.types";

function recomputeProgress(checklist: MyWorkChecklistItem[]) {
  const totalCount = checklist.length;
  const completedCount = checklist.filter((i) => i.isCompleted).length;
  const remainingCount = Math.max(0, totalCount - completedCount);
  const percentage =
    totalCount === 0 ? 100 : Math.round((completedCount / totalCount) * 100);
  return {
    completedCount,
    totalCount,
    remainingCount,
    percentage,
    allCompleted: totalCount === 0 || remainingCount === 0,
  };
}

export function MyWorkView({
  initialTasks,
  readOnly = false,
}: {
  initialTasks: MyWorkTask[];
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<MyWorkTask[]>(initialTasks);
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");
  const [search, setSearch] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Comment submission modal state for ticking/reopening a checklist item
  const [activeItemModal, setActiveItemModal] = useState<{
    taskId: string;
    item: MyWorkChecklistItem;
    mode: "completed" | "reopened";
  } | null>(null);
  const [commentText, setCommentText] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [submittingItem, setSubmittingItem] = useState(false);

  // Complete Task confirmation dialog state
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);
  const [completionComment, setCompletionComment] = useState("");
  const [completingTask, setCompletingTask] = useState(false);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  );

  const isMyAssignmentCompleted = (t: MyWorkTask) =>
    t.myAssignmentStatus === "completed" || t.status === "completed";

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const done = t.myAssignmentStatus === "completed" || t.status === "completed";
      if (filter === "active" && done) return false;
      if (filter === "completed" && !done) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.projectTitle.toLowerCase().includes(q) &&
        !(t.description ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, filter, search]);

  const stats = useMemo(() => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(
      (t) => t.myAssignmentStatus === "completed" || t.status === "completed",
    ).length;
    const activeTasks = totalTasks - completedTasks;
    const totalChecks = tasks.reduce((s, t) => s + t.progress.totalCount, 0);
    const doneChecks = tasks.reduce((s, t) => s + t.progress.completedCount, 0);
    return { totalTasks, completedTasks, activeTasks, totalChecks, doneChecks };
  }, [tasks]);

  function openItemModal(
    taskId: string,
    item: MyWorkChecklistItem,
    mode: "completed" | "reopened",
  ) {
    if (readOnly) return;
    setActiveItemModal({ taskId, item, mode });
    setCommentText("");
    setCommentError(null);
  }

  async function handleSubmitChecklistAction(e: React.FormEvent) {
    e.preventDefault();
    if (!activeItemModal || submittingItem) return;

    const trimmed = commentText.trim();
    if (activeItemModal.mode === "completed" && !trimmed) {
      setCommentError(
        "Please describe what you completed before marking this item done.",
      );
      return;
    }

    setSubmittingItem(true);
    setCommentError(null);

    try {
      const res = await fetch(
        `/api/v1/my-work/tasks/${activeItemModal.taskId}/checklist/${activeItemModal.item.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: activeItemModal.mode,
            comment: trimmed,
          }),
        },
      );

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        commentId?: string;
        isCompleted?: boolean;
        timestamp?: string;
        commentText?: string;
        authorName?: string;
        authorUserId?: string;
        actionType?: "completed" | "reopened";
      };

      if (!res.ok || !data.success) {
        const msg =
          data.error ||
          "Unable to complete this checklist item. Please try again.";
        setCommentError(msg);
        toast.error(msg);
        return;
      }

      const savedComment: ChecklistCommentRecord = {
        id: data.commentId ?? `c-${Date.now()}`,
        checklistItemId: activeItemModal.item.id,
        taskId: activeItemModal.taskId,
        assignedUserId: data.authorUserId ?? "",
        authorUserId: data.authorUserId ?? "",
        authorName: data.authorName ?? "You",
        actionType: data.actionType ?? activeItemModal.mode,
        commentText: data.commentText ?? trimmed,
        createdAt: data.timestamp ?? new Date().toISOString(),
      };

      setTasks((prev) =>
        prev.map((task) => {
          if (task.id !== activeItemModal.taskId) return task;
          const nextChecklist = task.checklist.map((item) => {
            if (item.id !== activeItemModal.item.id) return item;
            const nowCompleted = Boolean(data.isCompleted);
            return {
              ...item,
              isCompleted: nowCompleted,
              completedBy: nowCompleted
                ? (data.authorUserId ?? item.completedBy)
                : item.completedBy,
              completedByName: nowCompleted
                ? (data.authorName ?? item.completedByName)
                : item.completedByName,
              completedAt: nowCompleted
                ? (data.timestamp ?? item.completedAt)
                : item.completedAt,
              comments: [savedComment, ...item.comments],
            };
          });

          const nextStatus =
            activeItemModal.mode === "completed" &&
            (task.status === "todo" || task.status === "backlog")
              ? "in_progress"
              : task.status;

          return {
            ...task,
            status: nextStatus,
            checklist: nextChecklist,
            progress: recomputeProgress(nextChecklist),
          };
        }),
      );

      setActiveItemModal(null);
      setCommentText("");
      toast.success(
        activeItemModal.mode === "completed"
          ? "Checklist item completed successfully."
          : "Checklist item reopened. Previous history preserved.",
      );
      router.refresh();
    } catch {
      const msg = "Unable to complete this checklist item. Please try again.";
      setCommentError(msg);
      toast.error(msg);
    } finally {
      setSubmittingItem(false);
    }
  }

  async function handleConfirmCompleteTask() {
    if (!selectedTask || completingTask) return;
    setCompletingTask(true);

    try {
      const res = await fetch(
        `/api/v1/my-work/tasks/${selectedTask.id}/complete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            comment: completionComment.trim() || undefined,
          }),
        },
      );

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        status?: string;
        myCompletedAt?: string;
        completedAt?: string | null;
        completedBy?: string | null;
        completedAssigneesCount?: number;
        totalAssigneesCount?: number;
        allAssigneesCompleted?: boolean;
      };

      if (!res.ok || !data.success) {
        toast.error(
          data.error || "Unable to complete this task. Please try again.",
        );
        return;
      }

      const nowIso = data.myCompletedAt ?? new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) =>
          t.id === selectedTask.id
            ? {
                ...t,
                status: data.status ?? t.status,
                myAssignmentStatus: "completed",
                myCompletedAt: nowIso,
                completedAt: data.completedAt ?? t.completedAt,
                completedBy: data.completedBy ?? t.completedBy,
                completedAssigneesCount:
                  data.completedAssigneesCount ?? t.completedAssigneesCount + 1,
                totalAssigneesCount:
                  data.totalAssigneesCount ?? t.totalAssigneesCount,
              }
            : t,
        ),
      );

      setConfirmCompleteOpen(false);
      setCompletionComment("");
      const multiNote =
        (data.totalAssigneesCount ?? 1) > 1
          ? ` (${data.completedAssigneesCount}/${data.totalAssigneesCount} members completed)`
          : "";
      toast.success(`"${selectedTask.title}" marked as completed${multiNote}.`);
      router.refresh();
    } catch {
      toast.error("Unable to complete this task. Please try again.");
    } finally {
      setCompletingTask(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Assigned tasks"
          value={stats.totalTasks}
          detail="Tasks assigned to you"
          accent
        />
        <StatCard
          label="In progress / open"
          value={stats.activeTasks}
          detail="Awaiting completion"
        />
        <StatCard
          label="Checklist items done"
          value={`${stats.doneChecks} / ${stats.totalChecks}`}
          detail={
            stats.totalChecks > 0
              ? `${Math.round((stats.doneChecks / stats.totalChecks) * 100)}% overall progress`
              : "No checklist items yet"
          }
        />
        <StatCard
          label="Completed tasks"
          value={stats.completedTasks}
          detail="Verified & finished"
        />
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-[10px] border border-line bg-surface p-1">
          {(
            [
              ["all", "All"],
              ["active", "Active"],
              ["completed", "Completed"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn(
                "rounded-[7px] px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                filter === key
                  ? "bg-brand text-[#080808]"
                  : "text-secondary hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assigned tasks or projects..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Assigned Tasks List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          title={
            tasks.length === 0
              ? "No tasks assigned to you yet"
              : "No matching tasks found"
          }
          description={
            tasks.length === 0
              ? "When a project manager or owner assigns a task to you, it will appear here with its interactive checklist."
              : "Try clearing your search or switching the status filter."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTasks.map((task) => {
            const isDone = isMyAssignmentCompleted(task);
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => setSelectedTaskId(task.id)}
                className="group block w-full text-left focus-visible:outline-none"
              >
                <Card
                  className={cn(
                    "h-full p-5 transition-all group-hover:border-brand/50 group-focus-visible:ring-2 group-focus-visible:ring-brand/40",
                    isDone && "opacity-85",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[12px] text-muted">
                        <FolderKanban
                          size={13}
                          className="shrink-0 text-brand"
                        />
                        <span className="truncate">{task.projectTitle}</span>
                      </div>
                      <h3 className="mt-1 text-[15px] font-medium text-ink group-hover:text-brand">
                        {task.title}
                      </h3>
                    </div>
                    <StatusPill value={isDone ? "completed" : task.status} />
                  </div>

                  {task.description && (
                    <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-secondary">
                      {task.description}
                    </p>
                  )}

                  {/* Checklist & Multi-Assignee Progress */}
                  <div className="mt-4 rounded-[10px] border border-line bg-surface-muted/60 p-3">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-ink">
                        {task.progress.totalCount > 0
                          ? `${task.progress.completedCount} / ${task.progress.totalCount} Completed`
                          : task.totalAssigneesCount > 1
                            ? `${task.completedAssigneesCount} / ${task.totalAssigneesCount} Members Completed`
                            : isDone
                              ? "Completed ✓"
                              : "Direct completion"}
                      </span>
                      <span className="font-mono text-[11px] font-medium text-brand">
                        {task.progress.totalCount > 0
                          ? `${task.progress.percentage}%`
                          : isDone
                            ? "100%"
                            : "Ready"}
                      </span>
                    </div>
                    {task.progress.totalCount > 0 && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-brand transition-all duration-300"
                          style={{ width: `${task.progress.percentage}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[12px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill value={task.priority} />
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted">
                        <CalendarDays size={12} />
                        {task.dueDate
                          ? formatDateInTz(task.dueDate)
                          : "No deadline"}
                      </span>
                      {task.assignees && task.assignees.length > 0 && (
                        <TaskAssigneesGroup
                          assignees={task.assignees}
                          size="xs"
                          maxVisible={4}
                          showNames="compact"
                        />
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-secondary group-hover:text-ink">
                      Open <ChevronRight size={14} />
                    </span>
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      )}

      {/* Task Work Execution Slide-Over Drawer */}
      <SlideOverSheet
        open={Boolean(selectedTask)}
        onClose={() => {
          if (!submittingItem && !completingTask) {
            setSelectedTaskId(null);
          }
        }}
        widthClass="max-w-xl"
      >
        {selectedTask && (
          <div className="flex h-full flex-col p-4 sm:p-6">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-brand">
                  <FolderKanban size={13} />
                  <span>{selectedTask.projectTitle}</span>
                </div>
                <h2 className="mt-1 text-[18px] font-medium text-ink">
                  {selectedTask.title}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusPill value={selectedTask.status} />
                  <StatusPill value={selectedTask.priority} />
                  <span className="inline-flex items-center gap-1 font-mono text-[12px] text-muted">
                    <CalendarDays size={13} />
                    Due{" "}
                    {selectedTask.dueDate
                      ? formatDateInTz(selectedTask.dueDate)
                      : "TBD"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTaskId(null)}
                aria-label="Close work view"
                className="rounded-[8px] p-1.5 text-muted hover:bg-surface-muted hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto py-5">
              {/* Assigned Collaborators & Individual Completion Progress */}
              {selectedTask.assignees && selectedTask.assignees.length > 0 && (
                <div className="rounded-[10px] border border-line bg-surface-muted/40 p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
                      Assigned Members ({selectedTask.assignees.length})
                    </span>
                    {selectedTask.totalAssigneesCount > 1 && (
                      <span className="rounded-full bg-brand/10 px-2 py-0.5 font-mono text-[11px] font-medium text-brand">
                        {selectedTask.completedAssigneesCount} /{" "}
                        {selectedTask.totalAssigneesCount} Members Completed
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedTask.assignees.map((member) => (
                      <div
                        key={member.id}
                        className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 text-[12px]"
                      >
                        <UserAvatar
                          userId={member.id}
                          src={member.avatarUrl}
                          name={member.name}
                          size="xs"
                        />
                        <span className="font-medium text-ink">
                          {member.name}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                            member.status === "completed"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : member.status === "in_progress"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-surface-muted text-muted",
                          )}
                        >
                          {member.status === "completed"
                            ? "Completed"
                            : member.status === "in_progress"
                              ? "In Progress"
                              : "Not Started"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {selectedTask.description && (
                <div className="rounded-[10px] border border-line bg-surface-muted/60 p-4 text-[13px] leading-6 text-ink">
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted">
                    Task Brief
                  </div>
                  <p className="whitespace-pre-wrap">
                    {selectedTask.description}
                  </p>
                </div>
              )}

              {/* Live Checklist Progress Card */}
              <div className="rounded-[12px] border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-medium text-ink">
                      Checklist Progress
                    </div>
                    <div className="mt-0.5 text-[12px] text-muted">
                      {selectedTask.progress.totalCount > 0 ? (
                        <>
                          {selectedTask.progress.completedCount} /{" "}
                          {selectedTask.progress.totalCount} Completed —{" "}
                          <span className="font-medium text-ink">
                            {selectedTask.progress.percentage}%
                          </span>{" "}
                          ({selectedTask.progress.remainingCount} remaining)
                        </>
                      ) : (
                        "No checklist items attached to this task."
                      )}
                    </div>
                  </div>
                  {selectedTask.progress.totalCount > 0 && (
                    <span className="rounded-full bg-brand/10 px-2.5 py-1 font-mono text-[12px] font-medium text-brand">
                      {selectedTask.progress.percentage}%
                    </span>
                  )}
                </div>
                {selectedTask.progress.totalCount > 0 && (
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-300"
                      style={{ width: `${selectedTask.progress.percentage}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Interactive Checklist */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-[14px] font-medium text-ink">
                    Checklist Items ({selectedTask.checklist.length})
                  </h3>
                  <span className="text-[12px] text-muted">
                    {readOnly
                      ? "Progress across all assignees"
                      : "Click an item to submit work comment & complete"}
                  </span>
                </div>

                {selectedTask.checklist.length === 0 ? (
                  <div className="rounded-[10px] border border-dashed border-line bg-surface-muted/40 p-6 text-center text-[13px] text-muted">
                    No checklist items were added to this task. You can mark it
                    completed once your work is ready.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedTask.checklist.map((item, idx) => {
                      const taskCompleted = selectedTask.status === "completed";
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "rounded-[12px] border p-4 transition-colors",
                            item.isCompleted
                              ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                              : "border-line bg-surface hover:border-brand/40",
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              disabled={taskCompleted || readOnly}
                              onClick={() =>
                                openItemModal(
                                  selectedTask.id,
                                  item,
                                  item.isCompleted ? "reopened" : "completed",
                                )
                              }
                              className="flex flex-1 items-start gap-3 text-left disabled:cursor-not-allowed"
                            >
                              <span className="mt-0.5 shrink-0">
                                {item.isCompleted ? (
                                  <CheckSquare
                                    size={18}
                                    className="text-emerald-600 dark:text-emerald-400"
                                  />
                                ) : (
                                  <Square
                                    size={18}
                                    className="text-muted hover:text-brand"
                                  />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={cn(
                                      "text-[14px] font-medium",
                                      item.isCompleted
                                        ? "text-muted line-through"
                                        : "text-ink",
                                    )}
                                  >
                                    {idx + 1}. {item.title}
                                  </span>
                                  <span
                                    className={cn(
                                      "rounded-full px-2 py-0.5 text-[11px] font-medium",
                                      item.isCompleted
                                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                        : "bg-surface-muted text-muted",
                                    )}
                                  >
                                    {item.isCompleted ? "Completed" : "Pending"}
                                  </span>
                                </div>
                                {item.isCompleted && item.completedAt && (
                                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                                    <span>
                                      Completed by{" "}
                                      <strong className="text-ink">
                                        {item.completedByName ?? "You"}
                                      </strong>
                                    </span>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1 font-mono">
                                      <Clock size={11} />
                                      {formatDateTimeInTz(item.completedAt)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </button>

                            {!taskCompleted && !readOnly && (
                              <div className="shrink-0">
                                {item.isCompleted ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openItemModal(
                                        selectedTask.id,
                                        item,
                                        "reopened",
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-[7px] border border-line px-2.5 py-1 text-[11px] font-medium text-secondary hover:bg-surface-muted hover:text-ink"
                                  >
                                    <RotateCcw size={11} /> Reopen
                                  </button>
                                ) : (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      openItemModal(
                                        selectedTask.id,
                                        item,
                                        "completed",
                                      )
                                    }
                                  >
                                    Complete
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Submitted Comments & Completion History */}
                          {item.comments.length > 0 && (
                            <div className="mt-3 space-y-2 border-t border-line/70 pt-3">
                              {item.comments.map((c) => (
                                <div
                                  key={c.id}
                                  className="rounded-[8px] bg-surface-muted/70 px-3 py-2 text-[12px]"
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                                      <MessageSquareText
                                        size={12}
                                        className="text-brand"
                                      />
                                      <UserAvatar
                                        userId={c.authorUserId}
                                        src={c.authorAvatarUrl}
                                        name={c.authorName}
                                        size="xs"
                                      />
                                      {c.authorName}
                                      <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] capitalize text-muted">
                                        {c.actionType}
                                      </span>
                                    </span>
                                    <span className="font-mono">
                                      {formatDateTimeInTz(c.createdAt)}
                                    </span>
                                  </div>
                                  <p className="mt-1 whitespace-pre-wrap text-secondary">
                                    {c.commentText}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer — Complete Task Rule */}
            <div className="border-t border-line pt-4">
              {readOnly ? (
                <p className="text-sm text-secondary">
                  Organization view.{" "}
                  <Link
                    href="/my-work?scope=personal"
                    className="text-brand-ink dark:text-brand"
                  >
                    Open your own assignments to update work.
                  </Link>
                </p>
              ) : isMyAssignmentCompleted(selectedTask) ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-[13px] text-emerald-700 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <CheckCircle2 size={16} />
                    Completed ✓
                    {selectedTask.totalAssigneesCount > 1 && (
                      <span className="font-mono text-[11px]">
                        ({selectedTask.completedAssigneesCount}/
                        {selectedTask.totalAssigneesCount} members)
                      </span>
                    )}
                  </span>
                  {(selectedTask.myCompletedAt || selectedTask.completedAt) && (
                    <span className="font-mono text-[12px]">
                      {formatDateTimeInTz(
                        (selectedTask.myCompletedAt || selectedTask.completedAt)!,
                      )}
                    </span>
                  )}
                </div>
              ) : !selectedTask.progress.allCompleted ? (
                <div className="flex items-start gap-2.5 rounded-[10px] border border-brand/25 bg-brand/[0.06] px-4 py-3 text-[13px] text-ink">
                  <AlertCircle
                    size={16}
                    className="mt-0.5 shrink-0 text-brand"
                  />
                  <div>
                    <div className="font-medium">
                      Complete all checklist items before marking this task as
                      completed.
                    </div>
                    <div className="mt-0.5 text-[12px] text-secondary">
                      {selectedTask.progress.remainingCount} checklist item
                      {selectedTask.progress.remainingCount === 1
                        ? ""
                        : "s"}{" "}
                      remaining ({selectedTask.progress.completedCount}/
                      {selectedTask.progress.totalCount} completed).
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-[12px] text-secondary">
                    {selectedTask.progress.totalCount > 0
                      ? `All ${selectedTask.progress.totalCount}/${selectedTask.progress.totalCount} checklist items completed.`
                      : "No checklist required — mark your assignment as completed when ready."}
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    disabled={completingTask}
                    onClick={() => {
                      setCompletionComment("");
                      setConfirmCompleteOpen(true);
                    }}
                  >
                    <CheckCircle2 size={16} />{" "}
                    {completingTask ? "Completing..." : "Mark as Completed"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverSheet>

      {/* Checklist Item Comment Submission Modal */}
      {activeItemModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checklist-comment-modal-title"
        >
          <Card className="w-full max-w-md p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-brand">
                  {activeItemModal.mode === "completed"
                    ? "Complete Checklist Item"
                    : "Reopen Checklist Item"}
                </div>
                <h3
                  id="checklist-comment-modal-title"
                  className="mt-1 text-[16px] font-medium text-ink"
                >
                  Checklist Item: {activeItemModal.item.title}
                </h3>
              </div>
              <button
                type="button"
                disabled={submittingItem}
                onClick={() => setActiveItemModal(null)}
                aria-label="Close modal"
                className="rounded-[8px] p-1 text-muted hover:bg-surface-muted hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitChecklistAction}
              className="mt-4 space-y-4"
            >
              <div>
                <label
                  htmlFor="checklist-comment-input"
                  className="mb-1.5 block text-[13px] font-medium text-ink"
                >
                  {activeItemModal.mode === "completed"
                    ? "What did you complete or how did you complete this task? *"
                    : "Why are you reopening this checklist item? (History is preserved)"}
                </label>
                <Textarea
                  id="checklist-comment-input"
                  rows={4}
                  required={activeItemModal.mode === "completed"}
                  disabled={submittingItem}
                  value={commentText}
                  onChange={(e) => {
                    setCommentText(e.target.value);
                    if (commentError) setCommentError(null);
                  }}
                  placeholder={
                    activeItemModal.mode === "completed"
                      ? "Describe what you completed, the work performed, or any important details..."
                      : "Optional note explaining what needs to be revisited..."
                  }
                />
                {commentError && (
                  <p className="mt-1.5 text-[12px] font-medium text-red-600 dark:text-red-400">
                    {commentError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submittingItem}
                  onClick={() => setActiveItemModal(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={submittingItem}
                  loadingText="Submitting..."
                >
                  {activeItemModal.mode === "completed"
                    ? "Submit & Complete Item"
                    : "Reopen Item"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Complete Task Confirmation Dialog */}
      {confirmCompleteOpen && selectedTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-task-confirm-title"
        >
          <Card className="w-full max-w-md p-6 shadow-xl">
            <h3
              id="complete-task-confirm-title"
              className="text-[16px] font-medium text-ink"
            >
              Are you sure you want to mark this task as completed?
            </h3>
            <p className="mt-1.5 text-[13px] text-secondary">
              This will mark the task completed and notify the task creator and
              workspace owner.
            </p>

            <div className="mt-4 space-y-2 rounded-[10px] border border-line bg-surface-muted/60 p-3.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Task</span>
                <span className="font-medium text-ink text-right">
                  {selectedTask.title}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Checklist</span>
                <span className="font-mono font-medium text-ink">
                  {selectedTask.progress.completedCount} /{" "}
                  {selectedTask.progress.totalCount} completed
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Completion</span>
                <span className="font-mono font-medium text-brand">
                  {selectedTask.progress.totalCount > 0
                    ? `${selectedTask.progress.percentage}%`
                    : "Direct completion"}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="direct-completion-comment"
                className="mb-1.5 block text-[12px] font-medium text-ink"
              >
                Completion note (optional)
              </label>
              <Textarea
                id="direct-completion-comment"
                rows={3}
                value={completionComment}
                disabled={completingTask}
                onChange={(e) => setCompletionComment(e.target.value)}
                placeholder="Summarize what you completed or share handoff notes..."
              />
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={completingTask}
                onClick={() => setConfirmCompleteOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                loading={completingTask}
                loadingText="Completing..."
                onClick={handleConfirmCompleteTask}
              >
                Mark as Completed
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
