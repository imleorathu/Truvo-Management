"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from "lucide-react";
import { Card, StatusPill, UserAvatar } from "@/components/ui";
import {
  TaskAssigneesGroup,
  resolveTaskAssigneeIds,
  type TaskAssigneeItem,
} from "@/components/shared";
import { cn } from "@/utils";
import type {
  DashboardComputedMetrics,
  DashboardPayload,
} from "../types/dashboard.types";

type TableTab = "projects" | "tasks" | "deadlines" | "team";
const PAGE_SIZE = 6;

export function DashboardDataTable({
  payload,
  metrics,
  showTeamTab,
}: {
  payload: DashboardPayload;
  metrics: DashboardComputedMetrics;
  showTeamTab: boolean;
}) {
  const [tab, setTab] = useState<TableTab>("projects");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const memberById = useMemo(
    () =>
      new Map(
        payload.members.map((m) => [
          m.user_id,
          { name: m.full_name, avatar: m.avatar_url ?? null, dept: m.department_name },
        ])
      ),
    [payload.members]
  );

  const projectById = useMemo(
    () => new Map(payload.projects.map((p) => [p.id, p.title])),
    [payload.projects]
  );

  const tabs: { key: TableTab; label: string; count: number }[] = [
    { key: "projects", label: "Recent Projects", count: metrics.projectHealth.length },
    { key: "tasks", label: "Recent Tasks", count: payload.tasks.length },
    {
      key: "deadlines",
      label: "Upcoming Deadlines",
      count: payload.tasks.filter((t) => t.due_date && t.status !== "completed").length,
    },
    ...(showTeamTab
      ? [{ key: "team" as const, label: "Team Overview", count: metrics.workload.length }]
      : []),
  ];

  const q = query.trim().toLowerCase();

  const filteredProjects = useMemo(() => {
    const list = metrics.projectHealth.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !(p.clientName ?? "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      sortAsc
        ? a.completionPct - b.completionPct
        : b.completionPct - a.completionPct
    );
  }, [metrics.projectHealth, statusFilter, q, sortAsc]);

  const filteredTasks = useMemo(() => {
    const list = payload.tasks.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      const projTitle = projectById.get(t.project_id) ?? "";
      const assigneeNames = resolveTaskAssigneeIds(t)
        .map((id) => memberById.get(id)?.name ?? "")
        .join(" ");
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !projTitle.toLowerCase().includes(q) &&
        !assigneeNames.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const da = a.due_date ?? "9999-12-31";
      const db = b.due_date ?? "9999-12-31";
      return sortAsc ? da.localeCompare(db) : db.localeCompare(da);
    });
  }, [payload.tasks, statusFilter, q, sortAsc, projectById, memberById]);

  const filteredDeadlines = useMemo(() => {
    const list = payload.tasks.filter((t) => {
      if (!t.due_date || t.status === "completed") return false;
      if (q && !t.title.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) =>
      sortAsc
        ? (b.due_date ?? "").localeCompare(a.due_date ?? "")
        : (a.due_date ?? "").localeCompare(b.due_date ?? "")
    );
  }, [payload.tasks, q, sortAsc]);

  const filteredTeam = useMemo(() => {
    const list = metrics.workload.filter((m) => {
      if (q && !m.fullName.toLowerCase().includes(q) && !(m.departmentName ?? "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      sortAsc ? a.assignedTasks - b.assignedTasks : b.assignedTasks - a.assignedTasks
    );
  }, [metrics.workload, q, sortAsc]);

  const totalItems =
    tab === "projects"
      ? filteredProjects.length
      : tab === "tasks"
        ? filteredTasks.length
        : tab === "deadlines"
          ? filteredDeadlines.length
          : filteredTeam.length;

  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;

  function handleExportCsv() {
    let headers: string[] = [];
    let rows: string[][] = [];
    if (tab === "projects") {
      headers = ["Project", "Client", "Status", "Progress %", "Due Date"];
      rows = filteredProjects.map((p) => [
        p.title,
        p.clientName ?? "",
        p.status,
        String(p.completionPct),
        p.dueDate ?? "",
      ]);
    } else if (tab === "tasks" || tab === "deadlines") {
      const src = tab === "tasks" ? filteredTasks : filteredDeadlines;
      headers = ["Task", "Project", "Assignee", "Priority", "Status", "Due Date"];
      rows = src.map((t) => [
        t.title,
        projectById.get(t.project_id) ?? "",
        resolveTaskAssigneeIds(t)
          .map((id) => memberById.get(id)?.name ?? "")
          .filter(Boolean)
          .join(", ") || "Unassigned",
        t.priority,
        t.status,
        t.due_date ?? "",
      ]);
    } else {
      headers = ["Member", "Department", "Open Tasks", "Completed", "Overdue"];
      rows = filteredTeam.map((m) => [
        m.fullName,
        m.departmentName ?? "",
        String(m.assignedTasks),
        String(m.completedTasks),
        String(m.overdueTasks),
      ]);
    }
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `truvo-${tab}-${payload.todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Workspace overview tables"
          className="flex flex-wrap items-center gap-1 rounded-[10px] border border-line bg-surface-muted/55 p-1"
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => {
                setTab(t.key);
                setStatusFilter("all");
                setPage(1);
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-medium transition-colors",
                tab === t.key
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink"
              )}
            >
              <span>{t.label}</span>
              <span className="rounded-full bg-surface-muted px-1.5 py-0.2 font-mono text-[10px] tabular-nums text-secondary">
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 sm:flex-initial">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              aria-label="Filter table rows"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Filter rows..."
              className="h-8 w-full rounded-[8px] border border-line bg-surface pl-8 pr-2.5 text-[12px] text-ink outline-none focus:border-ink/40"
            />
          </div>

          {(tab === "projects" || tab === "tasks") && (
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-[8px] border border-line bg-surface px-2.5 text-[12px] text-ink outline-none focus:border-ink/40"
            >
              <option value="all">All statuses</option>
              {tab === "projects" ? (
                <>
                  <option value="active">Active</option>
                  <option value="planning">Planning</option>
                  <option value="in_review">In Review</option>
                  <option value="on_hold">On Hold</option>
                  <option value="completed">Completed</option>
                </>
              ) : (
                <>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="internal_review">In Review</option>
                  <option value="blocked">Blocked</option>
                  <option value="completed">Completed</option>
                </>
              )}
            </select>
          )}

          <button
            type="button"
            onClick={() => setSortAsc((prev) => !prev)}
            aria-label="Toggle sort order"
            className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[12px] text-secondary hover:bg-surface-muted hover:text-ink"
          >
            <ArrowUpDown size={13} />
            <span className="hidden sm:inline">Sort</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            aria-label="Export table to CSV"
            className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[12px] text-secondary hover:bg-surface-muted hover:text-ink"
          >
            <Download size={13} />
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>
      </div>

      <div className="scrollbar-thin overflow-x-auto">
        {tab === "projects" && (
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="border-b border-line bg-surface-muted/60 text-[11px] font-medium uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Client</th>
                <th className="px-5 py-3">Progress</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredProjects.slice(startIdx, startIdx + PAGE_SIZE).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[13px] text-muted">
                    No matching projects found.
                  </td>
                </tr>
              ) : (
                filteredProjects.slice(startIdx, startIdx + PAGE_SIZE).map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-surface-muted/45">
                    <td className="px-5 py-3 font-medium text-ink">
                      <Link href={`/projects/${p.id}`} className="hover:text-brand">
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-secondary">{p.clientName ?? "Internal"}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${Math.min(100, Math.max(0, p.completionPct))}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-muted">
                          {p.completionPct}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill value={p.status} />
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-[12px] tabular-nums text-muted">
                      {p.dueDate ?? "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {(tab === "tasks" || tab === "deadlines") && (
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead className="border-b border-line bg-surface-muted/60 text-[11px] font-medium uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3">Task</th>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Assignee</th>
                <th className="px-5 py-3">Priority</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Due Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(tab === "tasks" ? filteredTasks : filteredDeadlines)
                .slice(startIdx, startIdx + PAGE_SIZE)
                .length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[13px] text-muted">
                    No matching tasks found.
                  </td>
                </tr>
              ) : (
                (tab === "tasks" ? filteredTasks : filteredDeadlines)
                  .slice(startIdx, startIdx + PAGE_SIZE)
                  .map((t) => {
                    const assignees: TaskAssigneeItem[] = resolveTaskAssigneeIds(t).map(
                      (uid) => {
                        const info = memberById.get(uid);
                        return {
                          id: uid,
                          name: info?.name ?? "Assigned",
                          avatarUrl: info?.avatar ?? null,
                        };
                      },
                    );
                    return (
                      <tr key={t.id} className="transition-colors hover:bg-surface-muted/45">
                        <td className="px-5 py-3 font-medium text-ink">
                          <Link href="/tasks" className="hover:text-brand">
                            {t.title}
                          </Link>
                        </td>
                        <td className="px-5 py-3 text-secondary">
                          {projectById.get(t.project_id) ?? "—"}
                        </td>
                        <td className="px-5 py-3">
                          <TaskAssigneesGroup
                            assignees={assignees}
                            size="xs"
                            maxVisible={4}
                            showNames="compact"
                          />
                        </td>
                        <td className="px-5 py-3">
                          <StatusPill value={t.priority} />
                        </td>
                        <td className="px-5 py-3">
                          <StatusPill value={t.status} />
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-[12px] tabular-nums text-muted">
                          {t.due_date ?? "—"}
                        </td>
                      </tr>
                    );
                  })
              )}
            </tbody>
          </table>
        )}

        {tab === "team" && (
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="border-b border-line bg-surface-muted/60 text-[11px] font-medium uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3">Member</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3 text-right">Active Tasks</th>
                <th className="px-5 py-3 text-right">Completed</th>
                <th className="px-5 py-3 text-right">Overdue</th>
                <th className="px-5 py-3 text-right">Workload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredTeam.slice(startIdx, startIdx + PAGE_SIZE).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[13px] text-muted">
                    No team members found.
                  </td>
                </tr>
              ) : (
                filteredTeam.slice(startIdx, startIdx + PAGE_SIZE).map((m) => {
                  const memberInfo = memberById.get(m.userId);
                  return (
                    <tr key={m.userId} className="transition-colors hover:bg-surface-muted/45">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            userId={m.userId}
                            src={memberInfo?.avatar ?? null}
                            name={m.fullName}
                            size="sm"
                          />
                          <span className="font-medium text-ink">{m.fullName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-secondary">{m.departmentName ?? "General"}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-ink">
                        {m.assignedTasks}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {m.completedTasks}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-brand-ink dark:text-brand">
                        {m.overdueTasks}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <StatusPill value={m.isOverloaded ? "overdue" : "active"} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[12px] text-muted">
        <span>
          Showing {totalItems === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, totalItems)} of {totalItems}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-line bg-surface text-secondary hover:bg-surface-muted hover:text-ink disabled:opacity-40"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="px-2 font-mono text-[11px] tabular-nums text-ink">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-line bg-surface text-secondary hover:bg-surface-muted hover:text-ink disabled:opacity-40"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </Card>
  );
}
