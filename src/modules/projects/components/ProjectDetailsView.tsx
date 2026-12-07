"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeading } from "@/components/page-heading";
import {
  Button,
  Card,
  FieldLabel,
  Input,
  Select,
  StatusPill,
  SubmitButton,
  Textarea,
  UserAvatar,
} from "@/components/ui";
import {
  TaskAssigneesGroup,
  resolveTaskAssigneeIds,
  type TaskAssigneeItem,
} from "@/components/shared";
import { cn, formatDateInTz, formatDateTimeInTz, formatNumberStable } from "@/utils";
import {
  addComment,
  addMilestone,
  createTask,
  toggleMilestone,
  updateProjectStatus,
} from "@/lib/actions";
import type { ProjectDetailData, ProjectMemberRecord } from "../types/project.types";
import { ProjectTeamCompletionCard } from "./ProjectTeamCompletionCard";

const BASE_TABS = [
  ["overview", "Overview"],
  ["tasks", "Tasks"],
  ["timeline", "Milestones and timeline"],
  ["files", "Files"],
  ["discussions", "Discussions"],
  ["team", "Team"],
] as const;

const STATUS_OPTIONS = [
  "planning",
  "active",
  "on_hold",
  "in_review",
  "completed",
] as const;

export function ProjectDetailsView({
  data,
  activeTab: initialTab,
}: {
  data: ProjectDetailData;
  activeTab: string;
}) {
  const router = useRouter();
  const {
    project,
    tasks,
    milestones,
    files,
    comments,
    orgMembers,
    canViewTeam,
    canViewTeamProgress,
    teamCompletion,
    canViewFinancials,
    canManageMembers,
    canUpdateStatus,
  } = data;
  const id = project.id;

  const visibleTabs = useMemo(() => {
    const base = canViewTeam
      ? [...BASE_TABS]
      : BASE_TABS.filter(([key]) => key !== "team");
    return canViewFinancials
      ? ([...base, ["financials", "Financials"] as const] as const)
      : base;
  }, [canViewTeam, canViewFinancials]);

  const safeInitialTab = visibleTabs.some(([k]) => k === initialTab)
    ? initialTab
    : "overview";

  // Instant client-side tab state (zero full-page reloads on tab clicks!)
  const [activeTab, setActiveTab] = useState<string>(safeInitialTab);
  const [projectStatus, setProjectStatus] = useState<string>(project.status);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  // Interactive Team state (synced with server props + resilient retry on error)
  const [membersList, setMembersList] = useState<ProjectMemberRecord[]>(
    data.projectMembers
  );
  const [membersError, setMembersError] = useState<string | null>(
    data.projectMembersError ?? null
  );
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState("contributor");
  const [addingMember, setAddingMember] = useState(false);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  useEffect(() => {
    setMembersList(data.projectMembers);
    setMembersError(data.projectMembersError ?? null);
  }, [data.projectMembers, data.projectMembersError]);

  const refreshProjectMembers = useCallback(async () => {
    if (!canViewTeam) return;
    setLoadingMembers(true);
    setMembersError(null);
    try {
      const res = await fetch(`/api/v1/projects/${id}/members`, {
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as {
        members?: ProjectMemberRecord[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(body.members)) {
        setMembersError(
          body.error ?? "Unable to load project members. Please try again."
        );
        return;
      }
      setMembersList(body.members);
    } catch {
      setMembersError("Unable to load project members. Please try again.");
    } finally {
      setLoadingMembers(false);
    }
  }, [canViewTeam, id]);

  // Discussions client state
  const [postingComment, setPostingComment] = useState(false);
  const [commentBody, setCommentBody] = useState("");

  const doneCount = tasks.filter((t) => t.status === "completed").length;
  const progress = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  function switchTab(nextTab: string) {
    if (nextTab === "financials" && !canViewFinancials) return;
    if (nextTab === "team" && !canViewTeam) return;
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      window.history.replaceState(null, "", url.toString());
    }
  }

  async function handleStatusChange(nextStatus: string) {
    if (!canUpdateStatus || updatingStatus || nextStatus === projectStatus) return;
    const prev = projectStatus;
    setProjectStatus(nextStatus);
    setUpdatingStatus(nextStatus);
    try {
      await updateProjectStatus(id, nextStatus);
      toast.success(`Project status updated to ${nextStatus.replaceAll("_", " ")}.`);
      router.refresh();
    } catch (err: unknown) {
      setProjectStatus(prev);
      toast.error(
        err instanceof Error ? err.message : "Unable to update project status."
      );
    } finally {
      setUpdatingStatus(null);
    }
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentBody.trim() || postingComment) return;
    setPostingComment(true);
    try {
      await addComment("project", id, commentBody.trim(), `/projects/${id}`);
      setCommentBody("");
      toast.success("Comment posted.");
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Unable to post comment."
      );
    } finally {
      setPostingComment(false);
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId || addingMember) return;
    setAddingMember(true);
    try {
      const res = await fetch(`/api/v1/projects/${id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: selectedUserId,
          projectRole: selectedRole,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        member?: ProjectMemberRecord;
      };
      if (!res.ok || !body.member) {
        toast.error(body.error ?? "Unable to assign member.");
        return;
      }
      setMembersList((prev) => {
        const exists = prev.some((m) => m.user_id === body.member!.user_id);
        return exists
          ? prev.map((m) =>
              m.user_id === body.member!.user_id ? body.member! : m
            )
          : [...prev, body.member!];
      });
      setSelectedUserId("");
      toast.success(`${body.member.full_name} added to project.`);
      router.refresh();
    } catch {
      toast.error("Unable to assign member. Please try again.");
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(userId: string, fullName: string) {
    if (removingUserId) return;
    setRemovingUserId(userId);
    try {
      const res = await fetch(
        `/api/v1/projects/${id}/members?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" }
      );
      const body = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        openTasksRemaining?: number;
      };
      if (!res.ok || !body.success) {
        toast.error(body.error ?? "Unable to remove member.");
        return;
      }
      setMembersList((prev) => prev.filter((m) => m.user_id !== userId));
      const warn =
        body.openTasksRemaining && body.openTasksRemaining > 0
          ? ` (${body.openTasksRemaining} open task(s) preserved for reassignment)`
          : "";
      toast.success(`${fullName} removed from project${warn}.`);
      router.refresh();
    } catch {
      toast.error("Unable to remove member. Please try again.");
    } finally {
      setRemovingUserId(null);
    }
  }

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return membersList;
    return membersList.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        (m.email ?? "").toLowerCase().includes(q) ||
        (m.org_role ?? "").toLowerCase().includes(q) ||
        m.project_role.toLowerCase().includes(q) ||
        (m.job_title ?? "").toLowerCase().includes(q)
    );
  }, [membersList, memberSearch]);

  return (
    <div className="space-y-6">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1.5 text-[13px] text-secondary hover:text-ink"
      >
        <ArrowLeft size={14} /> Back to projects
      </Link>

      <PageHeading
        title={project.title}
        description={`${project.client_name ?? "Internal project"} · Due ${
          project.due_date ? formatDateInTz(project.due_date) : "TBD"
        }`}
        action={
          <div className="flex items-center gap-2">
            <StatusPill value={project.priority} />
            <StatusPill value={projectStatus} />
          </div>
        }
      />

      {/* Instant Client-Side Tab Bar (Financials hidden unless projects.financials.view) */}
      <div
        role="tablist"
        aria-label="Project sections"
        className="flex flex-wrap gap-1.5 rounded-[12px] border border-line bg-surface p-1.5"
      >
        {visibleTabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => switchTab(key)}
            className={cn(
              "rounded-[8px] px-3.5 py-2 text-[13px] font-medium transition-colors",
              activeTab === key
                ? "bg-brand text-[#080808]"
                : "text-secondary hover:bg-surface-muted hover:text-ink"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2">
            <h2 className="text-[15px] font-medium text-ink">Project scope</h2>
            <p className="mt-2 whitespace-pre-wrap text-[14px] leading-6 text-secondary">
              {project.description ?? "No project description added yet."}
            </p>
            <div className="mt-6">
              <div className="mb-2 flex justify-between text-[13px]">
                <span className="text-secondary">Delivery completion</span>
                <span className="font-mono text-[12px] text-ink">
                  {progress}% ({doneCount}/{tasks.length} tasks)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-[15px] font-medium text-ink">Status control</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((s) => (
                <Button
                  key={s}
                  type="button"
                  variant={projectStatus === s ? "primary" : "outline"}
                  size="sm"
                  disabled={!canUpdateStatus || Boolean(updatingStatus)}
                  loading={updatingStatus === s}
                  loadingText="Updating..."
                  onClick={() => handleStatusChange(s)}
                  className={cn(
                    "w-full text-[12px] capitalize",
                    projectStatus !== s && "bg-surface-muted hover:border-brand"
                  )}
                >
                  {s.replaceAll("_", " ")}
                </Button>
              ))}
            </div>
            <div className="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
              <div className="flex justify-between">
                <span className="text-muted">Start date</span>
                <span className="font-mono text-[12px] text-ink">
                  {project.start_date ? formatDateInTz(project.start_date) : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Due date</span>
                <span className="font-mono text-[12px] text-ink">
                  {project.due_date ? formatDateInTz(project.due_date) : "—"}
                </span>
              </div>
              {canViewFinancials && (
                <div className="flex justify-between">
                  <span className="text-muted">Budget</span>
                  <span className="font-mono text-[12px] text-ink">
                    {project.budget
                      ? `LKR ${formatNumberStable(Number(project.budget))}`
                      : "—"}
                  </span>
                </div>
              )}
            </div>
          </Card>

          {canViewTeamProgress && teamCompletion && (
            <div className="lg:col-span-2">
              <ProjectTeamCompletionCard overview={teamCompletion} />
            </div>
          )}
        </div>
      )}

      {activeTab === "tasks" && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_.7fr]">
          <Card className="divide-y divide-line">
            <div className="px-5 py-4 text-[14px] font-medium text-ink">
              Project tasks ({tasks.length})
            </div>
            {tasks.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No tasks in this project yet.
              </div>
            ) : (
              tasks.map((t) => {
                const taskAssignees: TaskAssigneeItem[] = resolveTaskAssigneeIds(t).map(
                  (uid) => {
                    const member = orgMembers.find((m) => m.id === uid);
                    const pm = membersList.find((m) => m.user_id === uid);
                    return {
                      id: uid,
                      name: member?.name ?? pm?.full_name ?? "Assigned",
                      avatarUrl: member?.avatarUrl ?? pm?.avatar_url ?? null,
                      role: member?.role ?? pm?.org_role ?? null,
                    };
                  },
                );
                const completedSet = new Set(t.completed_assignee_ids ?? []);
                const totalCount = taskAssignees.length;
                const doneCount = taskAssignees.filter((a) =>
                  completedSet.has(a.id),
                ).length;
                const pct =
                  totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

                return (
                  <div
                    key={t.id}
                    className="space-y-2.5 px-5 py-3.5 text-[13px]"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink">{t.title}</span>
                          {totalCount > 0 && (
                            <span className="rounded-full bg-brand/10 px-2 py-0.5 font-mono text-[10px] font-medium text-brand">
                              {doneCount} / {totalCount} completed ({pct}%)
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                          <span>
                            Due {t.due_date ? formatDateInTz(t.due_date) : "TBD"} · Est.{" "}
                            {t.estimated_hours ?? 0}h
                          </span>
                          <span aria-hidden="true">·</span>
                          <TaskAssigneesGroup
                            assignees={taskAssignees}
                            size="xs"
                            maxVisible={4}
                            showNames="compact"
                          />
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <StatusPill value={t.priority} />
                        <StatusPill value={t.status} />
                      </div>
                    </div>

                    {totalCount > 0 && (
                      <div className="space-y-1.5">
                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full bg-line/70 dark:bg-surface-muted"
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${t.title} assignment completion`}
                        >
                          <div
                            className="h-full rounded-full bg-brand transition-all duration-500 ease-in-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {taskAssignees.map((member) => {
                            const isDone = completedSet.has(member.id);
                            const isInProg =
                              !isDone &&
                              (t.in_progress_assignee_ids ?? []).includes(
                                member.id,
                              );
                            return (
                              <span
                                key={member.id}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                                  isDone
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : isInProg
                                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                      : "bg-surface-muted text-muted",
                                )}
                              >
                                {member.name} —{" "}
                                {isDone
                                  ? "Completed"
                                  : isInProg
                                    ? "In Progress"
                                    : "Not Started"}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-[14px] font-medium text-ink">
              Add task to project
            </h3>
            <form action={createTask} className="mt-4 space-y-3">
              <input type="hidden" name="project_id" value={id} />
              <Input name="title" required placeholder="Task title" />
              <Textarea name="description" rows={2} placeholder="Task brief..." />
              <Select name="assignee_id" defaultValue="">
                <option value="">Unassigned</option>
                {orgMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Select name="priority" defaultValue="medium">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </Select>
                <Input name="due_date" type="date" />
              </div>
              <SubmitButton pendingText="Adding task..." className="w-full">
                Add task
              </SubmitButton>
            </form>
          </Card>
        </div>
      )}

      {activeTab === "timeline" && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <Card className="divide-y divide-line">
            <div className="px-5 py-4 text-[14px] font-medium text-ink">
              Milestones
            </div>
            {milestones.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No milestones yet.
              </div>
            ) : (
              milestones.map((m) => {
                const isDone = m.status === "completed";
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-5 py-4"
                  >
                    <form
                      action={toggleMilestone.bind(null, m.id, id, !isDone)}
                      className="flex items-center gap-3"
                    >
                      <button
                        type="submit"
                        aria-label={`Toggle milestone ${m.title}`}
                        className="text-brand"
                      >
                        {isDone ? (
                          <CheckCircle2 size={18} />
                        ) : (
                          <Circle size={18} className="text-muted" />
                        )}
                      </button>
                      <div>
                        <div
                          className={cn(
                            "text-[14px] font-medium",
                            isDone ? "line-through text-muted" : "text-ink"
                          )}
                        >
                          {m.title}
                        </div>
                        <div className="text-[12px] text-muted">
                          Target: {m.due_date ? formatDateInTz(m.due_date) : "TBD"}
                        </div>
                      </div>
                    </form>
                    <StatusPill value={m.status} />
                  </div>
                );
              })
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-[14px] font-medium text-ink">Add milestone</h3>
            <form action={addMilestone.bind(null, id)} className="mt-4 space-y-3">
              <FieldLabel>Milestone title *</FieldLabel>
              <Input
                name="title"
                required
                placeholder="e.g. Brand strategy sign-off"
              />
              <FieldLabel>Due date</FieldLabel>
              <Input name="due_date" type="date" />
              <SubmitButton pendingText="Saving milestone..." className="w-full">
                Save milestone
              </SubmitButton>
            </form>
          </Card>
        </div>
      )}

      {activeTab === "files" && (
        <Card className="divide-y divide-line">
          <div className="flex items-center justify-between px-5 py-4">
            <span className="text-[14px] font-medium text-ink">
              Project files ({files.length})
            </span>
            <Link href="/files" className="text-[13px] text-brand hover:underline">
              Upload in file manager
            </Link>
          </div>
          {files.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-muted">
              No files attached to this project yet.
            </div>
          ) : (
            files.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between px-5 py-3.5 text-[13px]"
              >
                <span className="font-medium text-ink">{f.file_name}</span>
                <span className="font-mono text-[12px] text-muted">
                  {f.mime_type ?? "file"}
                </span>
              </div>
            ))
          )}
        </Card>
      )}

      {activeTab === "discussions" && (
        <div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
          <Card className="divide-y divide-line">
            <div className="px-5 py-4 text-[14px] font-medium text-ink">
              Project discussions
            </div>
            {comments.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                Start a project thread.
              </div>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="px-5 py-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-ink">{c.author_name}</span>
                    <span className="font-mono text-[11px] text-muted">
                      {formatDateTimeInTz(c.created_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-5 text-secondary">
                    {c.body}
                  </p>
                </div>
              ))
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-[14px] font-medium text-ink">Post update</h3>
            <form onSubmit={handlePostComment} className="mt-4 space-y-3">
              <Textarea
                name="body"
                required
                rows={4}
                disabled={postingComment}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Share progress, blockers, or @mention a teammate..."
              />
              <Button
                type="submit"
                loading={postingComment}
                loadingText="Posting comment..."
                className="w-full"
              >
                Post comment
              </Button>
            </form>
          </Card>
        </div>
      )}

      {activeTab === "team" && canViewTeam && (
        <div className="space-y-6">
          {canViewTeamProgress && teamCompletion && (
            <ProjectTeamCompletionCard overview={teamCompletion} />
          )}
          <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <Card className="divide-y divide-line">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
              <span className="text-[14px] font-medium text-ink">
                Assigned project team ({membersList.length})
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search
                    size={13}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <Input
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Filter members..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={loadingMembers}
                  aria-label="Refresh project members"
                  title="Refresh project members"
                  onClick={() => void refreshProjectMembers()}
                  className="h-8 w-8 shrink-0 text-muted hover:text-ink"
                >
                  <RefreshCw size={13} className={loadingMembers ? "animate-spin" : ""} />
                </Button>
              </div>
            </div>
            {loadingMembers ? (
              <div
                role="status"
                className="p-8 text-center text-[13px] text-muted animate-pulse"
              >
                Loading Project Members...
              </div>
            ) : membersError ? (
              <div role="alert" className="p-8 text-center space-y-3">
                <p className="text-[13px] text-red-600 dark:text-red-400">
                  {membersError}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void refreshProjectMembers()}
                >
                  <RefreshCw size={13} /> Retry
                </Button>
              </div>
            ) : membersList.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No project members assigned yet.
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No matching project members.
              </div>
            ) : (
              filteredMembers.map((pm) => (
                <div
                  key={pm.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-[13px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar
                      userId={pm.user_id}
                      src={pm.avatar_url}
                      name={pm.full_name}
                      email={pm.email}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">
                        {pm.full_name}
                      </div>
                      {pm.email && (
                        <div className="truncate text-[12px] text-secondary">
                          {pm.email}
                        </div>
                      )}
                      <div className="text-[12px] text-muted">
                        <span className="capitalize">
                          {(pm.org_role ?? pm.job_title ?? "Agency team").replaceAll("_", " ")}
                        </span>
                        {pm.job_title && pm.org_role ? ` · ${pm.job_title}` : ""}
                        {" · "}Added {formatDateInTz(pm.created_at)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusPill value={pm.project_role} />
                    {canManageMembers && pm.user_id !== project.manager_id && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        loading={removingUserId === pm.user_id}
                        loadingText=""
                        aria-label={`Remove ${pm.full_name} from project`}
                        title="Remove from project"
                        onClick={() => handleRemoveMember(pm.user_id, pm.full_name)}
                        className="h-8 w-8 text-muted hover:text-red-600"
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </Card>

          {canManageMembers && (
            <Card className="p-5">
              <h3 className="text-[14px] font-medium text-ink">
                Assign team member
              </h3>
              <form onSubmit={handleAddMember} className="mt-4 space-y-3">
                <Select
                  name="user_id"
                  required
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                >
                  <option value="" disabled>
                    Select team member
                  </option>
                  {orgMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
                <Input
                  name="project_role"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  placeholder="Role (e.g. Lead designer, Copywriter)"
                />
                <Button
                  type="submit"
                  loading={addingMember}
                  loadingText="Saving member..."
                  className="w-full"
                >
                  Save Project Member
                </Button>
              </form>
            </Card>
          )}
          </div>
        </div>
      )}

      {activeTab === "financials" && canViewFinancials && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-5">
            <div className="text-[12px] text-muted">Project budget</div>
            <div className="mt-2 font-mono text-[24px] font-medium text-ink">
              LKR {formatNumberStable(Number(project.budget ?? 0))}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-[12px] text-muted">Billed (invoices)</div>
            <div className="mt-2 font-mono text-[24px] font-medium text-ink">
              LKR {formatNumberStable(data.totalInvoiced ?? 0)}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-[12px] text-muted">Direct margin</div>
            <div className="mt-2 font-mono text-[24px] font-medium text-brand">
              LKR{" "}
              {formatNumberStable(
                Number(project.budget ?? 0) - (data.totalExpenses ?? 0)
              )}
            </div>
            <div className="mt-1 text-[12px] text-muted">
              Expenses: LKR {formatNumberStable(data.totalExpenses ?? 0)}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
