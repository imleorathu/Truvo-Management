"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  archiveProject,
  createProject,
  createProjectTemplate,
  deleteProject,
  duplicateProject,
  updateProjectStatus,
} from "@/lib/actions";
import {
  Button,
  Card,
  FieldLabel,
  Input,
  Select,
  StatusPill,
  Textarea,
  ParticleButton,
  UserAvatar,
} from "@/components/ui";
import { ConfirmDialog, EmptyState } from "@/components/shared";
import { SegmentedControl } from "@/components/apple/segmented-control";
import {
  Archive,
  ArrowUpRight,
  CalendarDays,
  Check,
  Copy,
  GanttChart,
  LayoutGrid,
  List,
  Plus,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { differenceInDays } from "date-fns";
import { formatDateInTz, formatNumberStable, formatShortDateInTz } from "@/utils";
import { useProjectFilters } from "../hooks/useProjectFilters";
import type {
  ProjectOption,
  ProjectRecord,
  ProjectTemplateRecord,
} from "../types/project.types";

const PROJECT_STATUSES = [
  { key: "planning", label: "Planning" },
  { key: "active", label: "Active" },
  { key: "on_hold", label: "On hold" },
  { key: "in_review", label: "In review" },
  { key: "completed", label: "Completed" },
];

export function ProjectsView({
  projects,
  clients,
  departments,
  members,
  templates,
  canCreateProject = true,
  canViewFinancials = false,
  openNewDefault = false,
}: {
  projects: ProjectRecord[];
  clients: ProjectOption[];
  departments: ProjectOption[];
  members: ProjectOption[];
  templates: ProjectTemplateRecord[];
  canCreateProject?: boolean;
  canViewFinancials?: boolean;
  openNewDefault?: boolean;
}) {
  const {
    view,
    setView,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    clientMap,
    filteredProjects: filtered,
  } = useProjectFilters(projects, clients);

  const router = useRouter();
  const [showCreate, setShowCreate] = useState(openNewDefault && canCreateProject);
  const [showTemplate, setShowTemplate] = useState(false);
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState("");

  const filteredAssignableMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.role ?? "").toLowerCase().includes(q) ||
        (m.departmentName ?? "").toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  function toggleMemberSelection(id: string) {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const deptMap = useMemo(
    () => Object.fromEntries(departments.map((d) => [d.id, d.name])),
    [departments]
  );

  async function handleCreateSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || submittingRef.current) return;
    submittingRef.current = true;
    const formData = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await createProject(formData);
      toast.success("Project Created Successfully.");
      setSelectedMemberIds([]);
      setMemberSearch("");
      setShowCreate(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Unable to Assign Project Members. Please Try Again."
      );
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function handleCreateTemplate(formData: FormData) {
    setBusy(true);
    try {
      await createProjectTemplate(formData);
      toast.success("Project template saved.");
      setShowTemplate(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save template.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusDrop(projectId: string, nextStatus: string) {
    try {
      await updateProjectStatus(projectId, nextStatus);
      toast.success(`Moved project to ${nextStatus.replaceAll("_", " ")}`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Status update failed.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedControl
          id="projects-view"
          value={view}
          onChange={setView}
          options={[
            { value: "kanban", label: "Kanban", icon: <LayoutGrid size={14} /> },
            { value: "list", label: "List", icon: <List size={14} /> },
            { value: "table", label: "Table", icon: <Table2 size={14} /> },
            { value: "calendar", label: "Calendar", icon: <CalendarDays size={14} /> },
            { value: "gantt", label: "Gantt", icon: <GanttChart size={14} /> },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <Button size="sm" variant="outline" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? "Hide archived" : "Show archived"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowTemplate((v) => !v)}>
            Templates ({templates.length})
          </Button>
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus size={14} /> {showCreate ? "Close" : "New project"}
          </Button>
        </div>
      </div>

      {showTemplate && (
        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">Project templates</h2>
          <p className="mt-0.5 text-xs text-muted">
            Save reusable agency blueprints (e.g. Brand identity launch, Monthly ad campaign).
          </p>
          <form action={handleCreateTemplate} className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <FieldLabel>Template name *</FieldLabel>
              <Input name="name" required placeholder="e.g. Website launch sprint" />
            </div>
            <div>
              <FieldLabel>Description</FieldLabel>
              <Input name="description" placeholder="Standard 4-week website delivery" />
            </div>
            <div className="md:col-span-2">
              <FieldLabel>Default tasks (one per line)</FieldLabel>
              <Textarea
                name="tasks"
                rows={4}
                placeholder={"Discovery and sitemap\nUI/UX wireframes\nVisual design system\nDevelopment and QA"}
              />
            </div>
            <div className="flex justify-end gap-2 md:col-span-2">
              <Button type="button" variant="outline" onClick={() => setShowTemplate(false)}>
                Cancel
              </Button>
              <ParticleButton type="submit" disabled={busy} pendingLabel="Saving..." successLabel="Saved">
                Save template
              </ParticleButton>
            </div>
          </form>
        </Card>
      )}

      {showCreate && canCreateProject && (
        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">Create project</h2>
          <form onSubmit={handleCreateSubmit} className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <FieldLabel>Project title *</FieldLabel>
              <Input name="title" required placeholder="e.g. Q4 Brand Refresh" />
            </div>
            <div>
              <FieldLabel>Client</FieldLabel>
              <Select name="client_id" defaultValue="">
                <option value="">Internal / No client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Department</FieldLabel>
              <Select name="department_id" defaultValue="">
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Project manager</FieldLabel>
              <Select name="manager_id" defaultValue="">
                <option value="">Current user</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <Select name="status" defaultValue="planning">
                {PROJECT_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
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
              <FieldLabel>End / due date</FieldLabel>
              <Input name="due_date" type="date" />
            </div>
            {canViewFinancials && (
              <div>
                <FieldLabel>Budget (LKR)</FieldLabel>
                <Input name="budget" type="number" step="0.01" placeholder="500000" />
              </div>
            )}

            {/* Assign Project Members (Searchable Multi-Select) */}
            <div className="md:col-span-3 rounded-[10px] border border-line bg-surface-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <FieldLabel>Assign Project Members</FieldLabel>
                  <p className="text-[11px] text-muted">
                    Only selected members (plus the Project Manager and Owner/Admin) will see this project.
                  </p>
                </div>
                <span className="font-mono text-[11px] text-brand">
                  {selectedMemberIds.length} selected
                </span>
              </div>

              {selectedMemberIds.map((uid) => (
                <input key={uid} type="hidden" name="member_ids" value={uid} />
              ))}

              {selectedMemberIds.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedMemberIds.map((uid) => {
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
                          onClick={() => toggleMemberSelection(uid)}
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
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search team members by name, role, or department..."
                  className="h-9 pl-9 text-xs"
                />
              </div>

              <div className="mt-2.5 grid max-h-44 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {filteredAssignableMembers.map((m) => {
                  const isSelected = selectedMemberIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMemberSelection(m.id)}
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
                            {m.departmentName ? ` · ${m.departmentName}` : ""}
                          </div>
                        </div>
                      </div>
                      {isSelected && <Check size={14} className="shrink-0 text-brand" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {templates.length > 0 && (
              <div className="md:col-span-3">
                <FieldLabel>Start from template (optional)</FieldLabel>
                <Select name="template_id" defaultValue="">
                  <option value="">Blank project</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.default_tasks.length} default tasks)
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="md:col-span-3">
              <FieldLabel>Description and deliverables</FieldLabel>
              <Textarea name="description" rows={2} placeholder="Scope, key deliverables, KPIs..." />
            </div>
            <div className="flex justify-end gap-2 md:col-span-3">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={busy} loadingText="Creating Project...">
                Create Project
              </Button>
            </div>
          </form>
        </Card>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create your first client or internal agency project to manage milestones, tasks, files, and budgets."
          action={
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus size={14} /> Create project
            </Button>
          }
        />
      ) : view === "kanban" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {PROJECT_STATUSES.map((col) => {
            const colProjects = filtered.filter((p) =>
              col.key === "active"
                ? p.status === "active" || p.status === "in_progress"
                : p.status === col.key
            );
            return (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData("text/plain");
                  if (id) handleStatusDrop(id, col.key);
                }}
                className="flex min-h-[340px] flex-col rounded-[12px] border border-line bg-surface-muted/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-[12px] font-medium text-ink">{col.label}</span>
                  <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
                    {colProjects.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colProjects.map((p) => (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                      className="cursor-grab rounded-[10px] border border-line bg-surface p-3.5 shadow-subtle transition hover:border-brand active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/projects/${p.id}`} className="text-[13px] font-medium text-ink hover:text-brand">
                          {p.title}
                        </Link>
                        <StatusPill value={p.priority} />
                      </div>
                      <div className="mt-1.5 text-[12px] text-muted">
                        {p.client_id ? clientMap[p.client_id] : "Internal"} · {p.due_date ?? "No due date"}
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                        <span className="font-mono text-[12px] text-ink">
                          {p.budget ? `LKR ${formatNumberStable(Number(p.budget))}` : "—"}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => duplicateProject(p.id).then(() => toast.success("Project duplicated"))}
                            className="rounded p-1 text-muted hover:text-brand"
                            title="Duplicate"
                          >
                            <Copy size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              archiveProject(p.id, !p.archived).then(() =>
                                toast.success(p.archived ? "Restored" : "Archived")
                              )
                            }
                            className="rounded p-1 text-muted hover:text-brand"
                            title="Archive"
                          >
                            <Archive size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "list" ? (
        <div className="space-y-2.5">
          {filtered.map((p) => (
            <Card key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Link href={`/projects/${p.id}`} className="text-sm font-medium text-ink hover:text-brand">
                  {p.title}
                </Link>
                <div className="mt-1 text-xs text-muted">
                  {p.client_id ? clientMap[p.client_id] : "Internal"}
                  {p.department_id ? ` · ${deptMap[p.department_id] ?? ""}` : ""}
                  {` · Due ${p.due_date ?? "TBD"}`}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill value={p.priority} />
                <StatusPill value={p.status} />
                <Link
                  href={`/projects/${p.id}`}
                  className="inline-flex items-center gap-1 rounded-[8px] border border-line px-3 py-1.5 text-xs font-medium text-ink hover:border-brand hover:text-brand"
                >
                  Details <ArrowUpRight size={13} />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      ) : view === "table" ? (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-[13px]">
              <thead className="border-b border-line bg-surface-muted text-[12px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3">Client</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Priority</th>
                  <th className="px-5 py-3">Timeline</th>
                  <th className="px-5 py-3">Budget</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-muted/60">
                    <td className="px-5 py-3.5 font-medium text-ink">
                      <Link href={`/projects/${p.id}`} className="hover:text-brand">
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-muted">
                      {p.client_id ? clientMap[p.client_id] : "Internal"}
                    </td>
                    <td className="px-5 py-3.5"><StatusPill value={p.status} /></td>
                    <td className="px-5 py-3.5"><StatusPill value={p.priority} /></td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-muted">
                      {p.start_date ?? "—"} → {p.due_date ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-ink">
                      {p.budget ? `LKR ${formatNumberStable(Number(p.budget))}` : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => duplicateProject(p.id).then(() => toast.success("Duplicated"))}
                          className="rounded-lg p-1.5 text-muted hover:text-brand"
                          title="Duplicate"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="rounded-lg p-1.5 text-muted hover:text-brand"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : view === "calendar" ? (
        <Card className="p-5">
          <h3 className="text-sm font-medium text-ink">Project delivery calendar</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered
              .filter((p) => p.due_date)
              .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
              .map((p) => (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}`}
                  className="rounded-[10px] border border-line bg-surface-muted p-4 transition hover:border-brand"
                >
                  <div className="font-mono text-[12px] text-brand">
                    {formatDateInTz(p.due_date)}
                  </div>
                  <div className="mt-1 text-sm font-medium text-ink">{p.title}</div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs text-muted">
                      {p.client_id ? clientMap[p.client_id] : "Internal"}
                    </span>
                    <StatusPill value={p.status} />
                  </div>
                </Link>
              ))}
          </div>
        </Card>
      ) : (
        <Card className="p-6">
          <h3 className="text-sm font-medium text-ink">Gantt timeline overview</h3>
          <p className="mt-0.5 text-xs text-muted">
            Visual schedule bars computed from project start and due dates
          </p>
          <div className="mt-5 space-y-4">
            {filtered.map((p) => {
              const start = p.start_date ? new Date(p.start_date) : new Date(p.created_at);
              const end = p.due_date
                ? new Date(p.due_date)
                : new Date(start.getTime() + 14 * 86400000);
              const spanDays = Math.max(1, differenceInDays(end, start));
              const widthPct = Math.min(100, Math.max(12, Math.round((spanDays / 90) * 100)));
              return (
                <div key={p.id} className="grid items-center gap-3 md:grid-cols-[240px_1fr]">
                  <Link href={`/projects/${p.id}`} className="truncate text-xs font-medium text-ink hover:text-brand">
                    {p.title}
                  </Link>
                  <div className="relative h-8 overflow-hidden rounded-[8px] bg-surface-muted p-1">
                    <div
                      className="flex h-full items-center justify-between rounded-[6px] bg-brand px-3 font-mono text-[11px] font-medium text-[#080808]"
                      style={{ width: `${widthPct}%` }}
                    >
                      <span className="truncate">{formatShortDateInTz(start)}</span>
                      <span className="truncate">{formatShortDateInTz(end)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title ?? ""}"?`}
        description="This permanently removes the project and its associated milestones and tasks."
        confirmLabel="Delete project"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteProject(deleteTarget.id);
          toast.success("Project deleted.");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
