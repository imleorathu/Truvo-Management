import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { Card, StatusPill, cn } from "@/components/ui";
import {
  loadAssigneeCompletionMap,
  resolveCompletedAssigneeIds,
} from "@/modules/my-work/services/assignment-completion";

export default async function WorkloadPage({
  searchParams,
}: {
  searchParams: Promise<{ department?: string }>;
}) {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "team.workload.view");
  const supabase = await createClient();
  const departmentFilter = (await searchParams).department ?? "";

  const [membersRes, tasksRes, taskAssignmentsRes, timeRes, departmentsRes] =
    await Promise.all([
      readOrganizationRows(
        ctx,
        supabase
          .from("memberships")
          .select(
            "user_id, role, department_id, profiles(full_name, job_title, availability_status, weekly_capacity_hours)",
          )
          .eq("organization_id", ctx.organizationId),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("tasks")
          .select(
            "id, title, status, priority, assignee_id, estimated_hours, due_date",
          )
          .eq("organization_id", ctx.organizationId),
      ),
      (createAdminClient() ?? supabase)
        .from("task_assignments")
        .select("task_id, assigned_user_id")
        .eq("organization_id", ctx.organizationId)
        .limit(2000),
      readOrganizationRows(
        ctx,
        supabase
          .from("time_entries")
          .select("user_id, duration_minutes")
          .eq("organization_id", ctx.organizationId),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("departments")
          .select("id,name")
          .eq("organization_id", ctx.organizationId)
          .order("name"),
      ),
    ]);

  const rawTasks = (tasksRes.data ?? []) as Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    assignee_id: string | null;
    estimated_hours: number | null;
    due_date: string | null;
  }>;
  const assigneesByTask = new Map<string, Set<string>>();
  for (const row of taskAssignmentsRes.data ?? []) {
    const tid = String(row.task_id);
    const set = assigneesByTask.get(tid) ?? new Set<string>();
    set.add(String(row.assigned_user_id));
    assigneesByTask.set(tid, set);
  }
  const completionMap = await loadAssigneeCompletionMap(
    ctx.organizationId,
    rawTasks.map((t) => t.id),
  );
  const enrichedTasks = rawTasks
    .filter((t) => t.status !== "cancelled")
    .map((t) => {
      const set = new Set<string>(assigneesByTask.get(t.id) ?? []);
      if (t.assignee_id) set.add(t.assignee_id);
      const assigneeIds = Array.from(set);
      const completedAssigneeIds = resolveCompletedAssigneeIds({
        taskStatus: t.status,
        assigneeIds,
        perUserDone: completionMap.get(t.id),
      });
      return { ...t, assigneeIds, completedAssigneeIds };
    });

  type MemberJoin = {
    department_id: string | null;
    user_id: string;
    role: string;
    profiles: {
      full_name: string | null;
      job_title: string | null;
      availability_status: string | null;
      weekly_capacity_hours: number | null;
    } | null;
  };

  const rows = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter(
      (m) =>
        m.role !== "client" &&
        (!departmentFilter || m.department_id === departmentFilter) &&
        (ctx.role !== "department_manager" ||
          departmentsRes.data?.some((d) => d.id === m.department_id)),
    )
    .map((m) => {
      const memberTasks = enrichedTasks.filter((t) =>
        t.assigneeIds.includes(m.user_id),
      );
      const completedTasks = memberTasks.filter((t) =>
        t.completedAssigneeIds.includes(m.user_id),
      );
      const openTasks = memberTasks.filter(
        (t) => !t.completedAssigneeIds.includes(m.user_id),
      );
      const estHours = openTasks.reduce(
        (acc, t) => acc + Number(t.estimated_hours ?? 2),
        0,
      );
      const loggedHours =
        (timeRes.data ?? [])
          .filter((e) => e.user_id === m.user_id)
          .reduce((acc, e) => acc + Number(e.duration_minutes ?? 0), 0) / 60;
      const capacity = Number(m.profiles?.weekly_capacity_hours ?? 40);
      const utilization = Math.min(
        120,
        Math.round((estHours / Math.max(1, capacity)) * 100),
      );
      return {
        id: m.user_id,
        name: m.profiles?.full_name ?? "Team Member",
        departmentName:
          departmentsRes.data?.find((d) => d.id === m.department_id)?.name ??
          null,
        title: m.profiles?.job_title ?? m.role.replaceAll("_", " "),
        availability: m.profiles?.availability_status ?? "available",
        openCount: openTasks.length,
        doneCount: completedTasks.length,
        estHours: Math.round(estHours * 10) / 10,
        loggedHours: Math.round(loggedHours * 10) / 10,
        capacity,
        utilization,
      };
    });

  return (
    <div className="space-y-6">
      <PageHeading
        title="Team Workload & Capacity"
        description="Monitor assigned task load, estimated hours vs weekly capacity, and prevent bottlenecks."
      />

      <form className="flex flex-wrap items-center gap-3" action="/workload">
        <label className="text-sm text-ink">
          Department{" "}
          <select
            name="department"
            defaultValue={departmentFilter}
            className="ml-2 rounded-lg border border-line bg-surface p-2"
          >
            <option value="">All authorized departments</option>
            {departmentsRes.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-lg border border-line px-4 py-2 text-sm text-ink"
        >
          Apply Filter
        </button>
      </form>
      <div className="grid gap-4">
        {rows.map((r) => (
          <Card key={r.id} className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-ink">{r.name}</span>
                  <StatusPill value={r.availability} />
                  {r.utilization > 90 && <StatusPill value="high" />}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {r.title}
                  {r.departmentName ? ` · ${r.departmentName}` : ""}
                </div>
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <div>
                  <span className="text-muted">Open Tasks:</span>{" "}
                  <b className="text-ink">{r.openCount}</b>
                </div>
                <div>
                  <span className="text-muted">Completed:</span>{" "}
                  <b className="text-ink">{r.doneCount}</b>
                </div>
                <div>
                  <span className="text-muted">Allocated:</span>{" "}
                  <b className="text-ink">
                    {r.estHours}h / {r.capacity}h
                  </b>
                </div>
                <div>
                  <span className="text-muted">Logged:</span>{" "}
                  <b className="text-ink">{r.loggedHours}h</b>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-[11px] font-bold">
                <span className="text-muted">Capacity Utilization</span>
                <span
                  className={r.utilization > 90 ? "text-brand" : "text-ink"}
                >
                  {r.utilization}%
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-colors",
                    r.utilization > 85
                      ? "bg-brand"
                      : "bg-[#080808] dark:bg-[#F4F4F2]",
                  )}
                  style={{
                    width: `${Math.min(100, Math.max(3, r.utilization))}%`,
                  }}
                />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
