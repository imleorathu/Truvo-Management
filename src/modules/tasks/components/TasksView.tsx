"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  addChecklistItem,
  addComment,
  createTask,
  deleteTask,
  toggleChecklistItem,
} from "@/lib/actions";
import {
  Button,
  Card,
  FieldLabel,
  Input,
  Select,
  StatusPill,
  Textarea,
  UserAvatar,
} from "@/components/ui";
import {
  ConfirmDialog,
  EmptyState,
  TaskAssigneesGroup,
  resolveTaskAssigneeIds,
  type TaskAssigneeItem,
} from "@/components/shared";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { SlideOverSheet } from "@/components/apple/slide-over-sheet";
import {
  APPLE_SPRING_DEFAULT,
  formatDateTimeInTz,
  formatShortDateTimeInTz,
} from "@/utils";
import {
  Check,
  CheckSquare,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
  Square,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useTaskBoard } from "../hooks/useTaskBoard";
import type {
  TaskChecklistCommentItem,
  TaskChecklistCompletionItem,
  TaskChecklistItem,
  TaskCommentItem,
  TaskRecord,
} from "../types/task.types";

const COLUMNS = [
  { key: "backlog", label: "Backlog" },
  { key: "todo", label: "To do" },
  { key: "in_progress", label: "In progress" },
  { key: "internal_review", label: "Internal review" },
  { key: "client_review", label: "Client review" },
  { key: "revision", label: "Revision" },
  { key: "approved", label: "Approved" },
  { key: "completed", label: "Completed" },
];

export function TasksView({
  tasks: initialTasks,
  projects,
  members,
  checklists,
  checklistCompletions = [],
  checklistComments = [],
  comments,
  openNewDefault = false,
}: {
  tasks: TaskRecord[];
  projects: { id: string; title: string }[];
  members: { id: string; name: string; role?: string; avatarUrl?: string | null }[];
  checklists: TaskChecklistItem[];
  checklistCompletions?: TaskChecklistCompletionItem[];
  checklistComments?: TaskChecklistCommentItem[];
  comments: TaskCommentItem[];
  openNewDefault?: boolean;
}) {
  const {
    tasks,
    filteredTasks: filtered,
    view,
    setView,
    query,
    setQuery,
    projectFilter,
    setProjectFilter,
    assigneeFilter,
    setAssigneeFilter,
    moveTask,
    removeTaskOptimistic,
  } = useTaskBoard(initialTasks);

  const [showCreate, setShowCreate] = useState(openNewDefault);
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newCheckText, setNewCheckText] = useState("");
  const [newCommentText, setNewCommentText] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>([]);
  const [assigneeSearch, setAssigneeSearch] = useState("");

  const filteredAssignableMembers = useMemo(() => {
    const q = assigneeSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.role ?? "").toLowerCase().includes(q)
    );
  }, [members, assigneeSearch]);

  function toggleAssigneeSelection(id: string) {
    setSelectedAssigneeIds((prev) =>
      prev.includes(id) ? prev.filter((uid) => uid !== id) : [...prev, id]
    );
  }

  const projectMap = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.id, p.title])),
    [projects]
  );
  const memberMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m.name])),
    [members]
  );
  const memberById = useMemo(
    () =>
      new Map(
        members.map((m) => [
          m.id,
          { id: m.id, name: m.name, avatarUrl: m.avatarUrl ?? null, role: m.role ?? null },
        ])
      ),
    [members]
  );

  function getTaskAssignees(task: TaskRecord): TaskAssigneeItem[] {
    return resolveTaskAssigneeIds(task).map(
      (uid) =>
        memberById.get(uid) ?? {
          id: uid,
          name: memberMap[uid] ?? "Assigned",
          avatarUrl: null,
        }
    );
  }

  function assigneeAvatar(userId: string | null) {
    const member = members.find((m) => m.id === userId);
    return member ? <UserAvatar userId={member.id} src={member.avatarUrl} name={member.name} size="xs" className="mr-1 inline-flex align-middle" /> : null;
  }

  async function handleCreate(formData: FormData) {
    setBusy(true);
    try {
      await createTask(formData);
      toast.success("Task created.");
      setSelectedAssigneeIds([]);
      setAssigneeSearch("");
      setShowCreate(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to create task.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddCheck(taskId: string) {
    if (!newCheckText.trim()) return;
    await addChecklistItem(taskId, newCheckText);
    setNewCheckText("");
    toast.success("Checklist item added.");
  }

  async function handleAddComment(taskId: string) {
    if (!newCommentText.trim()) return;
    await addComment("task", taskId, newCommentText, "/tasks");
    setNewCommentText("");
    toast.success("Comment posted.");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedControl
          id="tasks-view"
          value={view}
          onChange={setView}
          options={[
            { value: "kanban", label: "Kanban", icon: <LayoutGrid size={14} /> },
            { value: "list", label: "List", icon: <List size={14} /> },
            { value: "table", label: "Table", icon: <Table2 size={14} /> },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9 w-44 py-1 text-xs"
          >
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 w-40 py-1 text-xs"
          >
            <option value="all">All assignees</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
          <div className="relative w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input
              aria-label="Search tasks"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus size={14} /> {showCreate ? "Close" : "New task"}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={APPLE_SPRING_DEFAULT}
          >
            <Card className="p-6">
              <h2 className="text-sm font-medium text-ink">Create task</h2>
              {projects.length === 0 ? (
                <p className="mt-2 text-xs text-muted">
                  Create a project first in the Projects module before adding tasks.
                </p>
              ) : (
                <form action={handleCreate} className="mt-4 grid gap-4 md:grid-cols-3">
                  <div>
                    <FieldLabel>Task title *</FieldLabel>
                    <Input name="title" required placeholder="e.g. Design Instagram carousel v1" />
                  </div>
                  <div>
                    <FieldLabel>Project *</FieldLabel>
                    <Select name="project_id" required defaultValue={projects[0]?.id ?? ""}>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <FieldLabel>Status</FieldLabel>
                    <Select name="status" defaultValue="todo">
                      {COLUMNS.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="md:col-span-3 rounded-[10px] border border-line bg-surface-muted/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <FieldLabel>Assignees (Multiple allowed)</FieldLabel>
                        <p className="text-[11px] text-muted">
                          Select one or more connected workspace members (any role). Each assignee receives this task in My Work.
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-brand">
                        {selectedAssigneeIds.length} selected
                      </span>
                    </div>

                    {selectedAssigneeIds.map((uid) => (
                      <input key={uid} type="hidden" name="assignee_ids" value={uid} />
                    ))}

                    {selectedAssigneeIds.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {selectedAssigneeIds.map((uid) => {
                          const m = members.find((item) => item.id === uid);
                          if (!m) return null;
                          return (
                            <span
                              key={uid}
                              className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/[0.08] py-1 pl-1.5 pr-2.5 text-[12px] font-medium text-ink"
                            >
                              <UserAvatar userId={m.id} src={m.avatarUrl} name={m.name} size="xs" />
                              <span>{m.name}</span>
                              <button
                                type="button"
                                onClick={() => toggleAssigneeSelection(uid)}
                                aria-label={`Remove ${m.name}`}
                                className="rounded-full p-0.5 text-muted hover:text-ink"
                              >
                                <X size={12} />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <div className="relative mt-3">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                      />
                      <Input
                        value={assigneeSearch}
                        onChange={(e) => setAssigneeSearch(e.target.value)}
                        placeholder="Search workspace members by name or role..."
                        aria-label="Search task assignees"
                        className="h-9 pl-9 text-xs"
                      />
                    </div>

                    <div className="mt-2.5 grid max-h-44 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                      {filteredAssignableMembers.map((m) => {
                        const isSelected = selectedAssigneeIds.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleAssigneeSelection(m.id)}
                            className={`flex items-center justify-between gap-2 rounded-[8px] border px-2.5 py-2 text-left text-[12px] transition-colors ${
                              isSelected
                                ? "border-brand bg-brand/[0.08] text-ink"
                                : "border-line bg-surface text-ink hover:border-brand/40"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <UserAvatar userId={m.id} src={m.avatarUrl} name={m.name} size="xs" />
                              <div className="min-w-0">
                                <div className="truncate font-medium">{m.name}</div>
                                <div className="truncate text-[10px] capitalize text-muted">
                                  {(m.role ?? "member").replaceAll("_", " ")}
                                </div>
                              </div>
                            </div>
                            {isSelected && <Check size={14} className="shrink-0 text-brand" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <FieldLabel>Reviewer</FieldLabel>
                    <Select name="reviewer_id" defaultValue="">
                      <option value="">None</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <FieldLabel>Priority</FieldLabel>
                    <Select name="priority" defaultValue="medium">
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel>Start date</FieldLabel>
                    <Input name="start_date" type="date" />
                  </div>
                  <div>
                    <FieldLabel>Due date</FieldLabel>
                    <Input name="due_date" type="date" />
                  </div>
                  <div>
                    <FieldLabel>Estimated hours</FieldLabel>
                    <Input name="estimated_hours" type="number" step="0.5" placeholder="4" />
                  </div>
                  <div>
                    <FieldLabel>Parent task (subtask of)</FieldLabel>
                    <Select name="parent_task_id" defaultValue="">
                      <option value="">Top-level task</option>
                      {tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <FieldLabel>Recurring schedule</FieldLabel>
                    <Select name="recurring_rule" defaultValue="">
                      <option value="">One-time</option>
                      <option value="weekly">Weekly</option>
                      <option value="biweekly">Bi-weekly</option>
                      <option value="monthly">Monthly</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel>Tags (comma-separated)</FieldLabel>
                    <Input name="tags" placeholder="design, urgent, q4" />
                  </div>
                  <div className="md:col-span-3">
                    <FieldLabel>Description</FieldLabel>
                    <Textarea name="description" rows={2} placeholder="Brief, acceptance criteria, references..." />
                  </div>
                  <div className="flex justify-end gap-2 md:col-span-3">
                    <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={busy} loadingText="Creating task...">
                      Create task
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {filtered.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          description="Create tasks, assign teammates, and drag cards across columns to update workflow status in Supabase."
          action={
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus size={14} /> New task
            </Button>
          }
        />
      ) : view === "kanban" ? (
        <div className="scrollbar-thin flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData("text/plain");
                  if (id) moveTask(id, col.key);
                }}
                className="flex min-h-[420px] w-[275px] shrink-0 flex-col rounded-[12px] border border-line bg-surface-muted/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-[12px] font-medium text-ink">{col.label}</span>
                  <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => {
                    const checks = checklists.filter((c) => c.task_id === t.id);
                    const doneChecks = checks.filter((c) => c.completed).length;
                    const taskComments = comments.filter((c) => c.entity_id === t.id).length;
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                        onClick={() => setSelectedTask(t)}
                        className="cursor-pointer rounded-[10px] border border-line bg-surface p-3.5 shadow-subtle transition hover:border-brand"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-[13px] font-medium text-ink">{t.title}</div>
                          <StatusPill value={t.priority} />
                        </div>
                        <div className="mt-1.5 text-[12px] text-muted">
                          {projectMap[t.project_id] ?? "Project"} · {t.due_date ?? "No due date"}
                        </div>
                        {t.tags && t.tags.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {t.tags.slice(0, 3).map((tag) => (
                              <span key={tag} className="rounded bg-brand/10 px-1.5 py-0.5 font-mono text-[10px] text-brand-ink dark:text-brand">
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-muted">
                          <TaskAssigneesGroup
                            assignees={getTaskAssignees(t)}
                            size="xs"
                            maxVisible={3}
                            maxNames={1}
                            showNames="compact"
                          />
                          <div className="flex shrink-0 items-center gap-2 font-mono">
                            {checks.length > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                <CheckSquare size={11} /> {doneChecks}/{checks.length}
                              </span>
                            )}
                            {taskComments > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                <MessageSquare size={11} /> {taskComments}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "list" ? (
        <div className="space-y-2.5">
          {filtered.map((t) => (
            <Card
              key={t.id}
              className="flex cursor-pointer flex-col gap-3 p-4 transition hover:border-brand sm:flex-row sm:items-center sm:justify-between"
            >
              <div onClick={() => setSelectedTask(t)} className="min-w-0 flex-1">
                <div className="text-[14px] font-medium text-ink">{t.title}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                  <span>{projectMap[t.project_id] ?? "Project"}</span>
                  <span aria-hidden="true">·</span>
                  <TaskAssigneesGroup
                    assignees={getTaskAssignees(t)}
                    size="xs"
                    maxVisible={4}
                    showNames="compact"
                  />
                  <span aria-hidden="true">·</span>
                  <span>Due {t.due_date ?? "TBD"}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusPill value={t.priority} />
                <select
                  aria-label={`Change status for ${t.title}`}
                  value={t.status}
                  onChange={(e) => moveTask(t.id, e.target.value)}
                  className="rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink"
                >
                  {COLUMNS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-[13px]">
              <thead className="border-b border-line bg-surface-muted text-[12px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3">Assignee</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Priority</th>
                  <th className="px-5 py-3">Due date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTask(t)}
                    className="cursor-pointer hover:bg-surface-muted/60"
                  >
                    <td className="px-5 py-3.5 font-medium text-ink">{t.title}</td>
                    <td className="px-5 py-3.5 text-muted">{projectMap[t.project_id] ?? "—"}</td>
                    <td className="px-5 py-3.5 text-ink">
                      <TaskAssigneesGroup
                        assignees={getTaskAssignees(t)}
                        size="xs"
                        maxVisible={4}
                        showNames="compact"
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        aria-label={`Change status for ${t.title}`}
                        value={t.status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => moveTask(t.id, e.target.value)}
                        className="rounded-[8px] border border-line bg-surface px-2 py-1 text-[12px] font-medium text-ink"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3.5"><StatusPill value={t.priority} /></td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-muted">{t.due_date ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <SlideOverSheet
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        side="right"
        widthClass="max-w-xl"
      >
        {selectedTask && (
          <div className="scrollbar-thin h-full overflow-y-auto bg-surface p-6">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <div className="text-[12px] text-brand-ink dark:text-brand">
                  {projectMap[selectedTask.project_id] ?? "Project"} · Drag right or Esc to close
                </div>
                <h3 className="type-title mt-1 text-xl font-medium text-ink">
                  {selectedTask.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="apple-press rounded-[8px] p-2 text-muted hover:bg-surface-muted hover:text-ink"
                aria-label="Close task inspector"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Select
                value={selectedTask.status}
                onChange={(e) => {
                  moveTask(selectedTask.id, e.target.value);
                  setSelectedTask({ ...selectedTask, status: e.target.value });
                }}
                className="w-44 py-1.5 text-xs font-medium"
              >
                {COLUMNS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <StatusPill value={selectedTask.priority} />
              <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={13} /> Delete
              </Button>
            </div>

            {selectedTask.description && (
              <p className="mt-4 whitespace-pre-wrap rounded-[10px] bg-surface-muted p-4 text-[13px] leading-6 text-ink">
                {selectedTask.description}
              </p>
            )}

            <div className="mt-4 rounded-[10px] border border-line bg-surface-muted/40 p-3.5">
              {(() => {
                const assignees = getTaskAssignees(selectedTask);
                const doneSet = new Set(
                  selectedTask.completed_assignee_ids ?? [],
                );
                const doneCount = assignees.filter((a) =>
                  doneSet.has(a.id),
                ).length;
                const pct =
                  assignees.length > 0
                    ? Math.round((doneCount / assignees.length) * 100)
                    : 0;
                return (
                  <>
                    <div className="mb-2 flex items-center justify-between gap-2 text-[12px] font-medium text-muted">
                      <span>Assigned Members ({assignees.length})</span>
                      {assignees.length > 0 && (
                        <span className="rounded-full bg-brand/10 px-2 py-0.5 font-mono text-[10px] text-brand">
                          Completed: {doneCount} / {assignees.length} ({pct}%)
                        </span>
                      )}
                    </div>
                    {assignees.length > 0 && (
                      <div
                        className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-line/70 dark:bg-surface-muted"
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Assigned members completion"
                      >
                        <div
                          className="h-full rounded-full bg-brand transition-all duration-500 ease-in-out"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                    {assignees.length === 0 ? (
                      <span className="text-[12px] text-muted">Unassigned</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {assignees.map((member) => {
                          const isDone = doneSet.has(member.id);
                          const isInProg =
                            !isDone &&
                            (
                              selectedTask.in_progress_assignee_ids ?? []
                            ).includes(member.id);
                          return (
                            <span
                              key={member.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pl-1 pr-2 text-[11px] text-ink"
                            >
                              <UserAvatar
                                userId={member.id}
                                src={member.avatarUrl}
                                name={member.name}
                                size="xs"
                              />
                              <span>{member.name}</span>
                              <span
                                className={
                                  isDone
                                    ? "rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                                    : isInProg
                                      ? "rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                                      : "rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted"
                                }
                              >
                                {isDone
                                  ? "Completed"
                                  : isInProg
                                    ? "In Progress"
                                    : "Not Started"}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="mt-6">
              {(() => {
                const taskItems = checklists.filter(
                  (c) => c.task_id === selectedTask.id
                );
                const taskComps = checklistCompletions.filter(
                  (cc) => cc.task_id === selectedTask.id
                );
                const taskCheckComments = checklistComments.filter(
                  (cc) => cc.task_id === selectedTask.id
                );
                const assigneeIds = Array.from(
                  new Set([
                    ...resolveTaskAssigneeIds(selectedTask),
                    ...taskComps.map((c) => c.assigned_user_id),
                  ])
                );

                return (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="text-[13px] font-medium text-ink">
                        Checklist ({taskItems.length})
                      </div>
                      {assigneeIds.length > 0 && (
                        <span className="text-[11px] text-muted">
                          {assigneeIds.length} assigned{" "}
                          {assigneeIds.length === 1 ? "member" : "members"}
                        </span>
                      )}
                    </div>

                    {/* Per-Assignee Checklist Execution Progress (Read-Only Monitoring for Owner/Creator) */}
                    {taskItems.length > 0 && assigneeIds.length > 0 && (
                      <div className="mt-3 space-y-3">
                        {assigneeIds.map((uid) => {
                          const userComps = taskComps.filter(
                            (c) => c.assigned_user_id === uid && c.is_completed
                          );
                          const completedIds = new Set(
                            userComps.map((c) => c.checklist_item_id)
                          );
                          const pct = Math.round(
                            (completedIds.size / taskItems.length) * 100
                          );
                          const compByItem = new Map(
                            userComps.map((c) => [c.checklist_item_id, c])
                          );

                          return (
                            <div
                              key={uid}
                              className="rounded-[10px] border border-line bg-surface-muted/50 p-3.5"
                            >
                              <div className="flex items-center justify-between text-[12px]">
                                <span className="font-medium text-ink">
                                  {assigneeAvatar(uid)}{memberMap[uid] ?? "Assigned User"} — Progress
                                </span>
                                <span className="font-mono font-medium text-brand">
                                  {completedIds.size}/{taskItems.length} — {pct}%
                                </span>
                              </div>
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
                                <div
                                  className="h-full rounded-full bg-brand transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>

                              <div className="mt-3 space-y-2">
                                {taskItems.map((item, idx) => {
                                  const comp = compByItem.get(item.id);
                                  const itemComments = taskCheckComments.filter(
                                    (cm) =>
                                      cm.checklist_item_id === item.id &&
                                      cm.assigned_user_id === uid
                                  );
                                  return (
                                    <div
                                      key={item.id}
                                      className="rounded-[8px] border border-line bg-surface px-3 py-2 text-[12px]"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span
                                          className={
                                            comp
                                              ? "font-medium text-ink"
                                              : "text-secondary"
                                          }
                                        >
                                          {idx + 1}. {item.title}
                                        </span>
                                        <span
                                          className={
                                            comp
                                              ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                                              : "rounded-full bg-surface-muted px-2 py-0.5 text-[10px] text-muted"
                                          }
                                        >
                                          {comp ? "Completed" : "Pending"}
                                        </span>
                                      </div>
                                      {comp?.completed_at && (
                                        <div className="mt-1 text-[11px] text-muted">
                                          Completed by{" "}
                                          <strong className="text-ink">
                                            {comp.completed_by
                                              ? memberMap[comp.completed_by] ?? "Assignee"
                                              : memberMap[uid] ?? "Assignee"}
                                          </strong>{" "}
                                          · {formatDateTimeInTz(comp.completed_at)}
                                        </div>
                                      )}
                                      {itemComments.length > 0 && (
                                        <div className="mt-1.5 space-y-1 border-t border-line/60 pt-1.5">
                                          {itemComments.map((cm) => (
                                            <div
                                              key={cm.id}
                                              className="text-[11px] text-secondary"
                                            >
                                              <span className="font-medium text-ink">
                                                <UserAvatar userId={cm.author_user_id} src={cm.author_avatar_url} name={cm.author_name} size="xs" className="mr-1 inline-flex align-middle" />{cm.author_name} ({cm.action_type}):
                                              </span>{" "}
                                              {cm.comment_text}
                                              <span className="ml-1.5 font-mono text-[10px] text-muted">
                                                {formatDateTimeInTz(cm.created_at)}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Original Checklist Management (Creator / Editor) */}
                    {assigneeIds.length === 0 && taskItems.length > 0 && (
                      <div className="mt-2.5 space-y-2">
                        {taskItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              toggleChecklistItem(item.id, !item.completed)
                            }
                            className="flex w-full items-center gap-2.5 rounded-[8px] border border-line bg-surface-muted px-3 py-2 text-left text-[13px]"
                          >
                            {item.completed ? (
                              <CheckSquare size={15} className="text-brand" />
                            ) : (
                              <Square size={15} className="text-muted" />
                            )}
                            <span
                              className={
                                item.completed
                                  ? "line-through text-muted"
                                  : "text-ink"
                              }
                            >
                              {item.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="mt-2.5 flex gap-2">
                      <Input
                        value={newCheckText}
                        onChange={(e) => setNewCheckText(e.target.value)}
                        placeholder="Add checklist item..."
                        className="h-9 text-xs"
                      />
                      <Button
                        size="sm"
                        type="button"
                        onClick={() => handleAddCheck(selectedTask.id)}
                      >
                        Add
                      </Button>
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="mt-6">
              <div className="text-[13px] font-medium text-ink">Comments</div>
              <div className="mt-2.5 space-y-2.5">
                {comments
                  .filter((c) => c.entity_id === selectedTask.id)
                  .map((c) => (
                    <div key={c.id} className="rounded-[10px] border border-line bg-surface-muted p-3 text-[13px]">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-ink"><UserAvatar userId={c.author_user_id ?? undefined} src={c.author_avatar_url} name={c.author_name} size="xs" className="mr-1 inline-flex align-middle" />{c.author_name}</span>
                        <span className="font-mono text-[11px] text-muted">
                          {formatShortDateTimeInTz(c.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-secondary">{c.body}</p>
                    </div>
                  ))}
              </div>
              <div className="mt-3 flex gap-2">
                <Input
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  placeholder="Write a comment or @mention..."
                  className="h-9 text-xs"
                />
                <Button size="sm" type="button" onClick={() => handleAddComment(selectedTask.id)}>
                  Post
                </Button>
              </div>
            </div>
          </div>
        )}
      </SlideOverSheet>

      <ConfirmDialog
        open={confirmDelete && Boolean(selectedTask)}
        title={`Delete "${selectedTask?.title ?? ""}"?`}
        description="This removes the task and its checklist items."
        confirmLabel="Delete task"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (!selectedTask) return;
          await deleteTask(selectedTask.id);
          removeTaskOptimistic(selectedTask.id);
          setConfirmDelete(false);
          setSelectedTask(null);
          toast.success("Task deleted.");
        }}
      />
    </div>
  );
}
