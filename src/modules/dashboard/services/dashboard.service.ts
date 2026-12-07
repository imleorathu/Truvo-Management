import { hasOrganizationWideOwnerAccess } from "@/lib/rbac/organization-visibility";
import { readOrganizationRows } from "@/services/supabase/organization-read";
import { subDays, format } from "date-fns";
import { createClient } from "@/services/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import { hasPermission } from "@/lib/rbac/permissions";
import { getLocalWorkDate } from "@/utils";
import { withReadRetry } from "@/utils/reliability";
import { loadAssigneeCompletionMap } from "@/modules/my-work/services/assignment-completion";
import type { WorkspaceContext } from "@/types";
import type {
  DashboardActivityRow,
  DashboardApprovalRow,
  DashboardAttendanceRow,
  DashboardClientRow,
  DashboardDepartmentRow,
  DashboardFinanceSummary,
  DashboardLeaveRow,
  DashboardMemberRow,
  DashboardMilestoneRow,
  DashboardPayload,
  DashboardProjectRow,
  DashboardRoleTier,
  DashboardTaskRow,
  DashboardWorkLogRow,
} from "../types/dashboard.types";

type MemberJoin = {
  department_id: string | null;
  user_id: string;
  role: string;
  profiles: {
    full_name: string | null;
    avatar_url?: string | null;
    department_id: string | null;
    weekly_capacity_hours: number | null;
    availability_status: string | null;
  } | null;
};

type ActivityJoin = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  summary: string | null;
  created_at: string;
  profiles: { full_name: string | null; avatar_url?: string | null } | null;
};

export function resolveRoleTier(role: string): DashboardRoleTier {
  if (["owner", "admin", "finance_manager"].includes(role)) {
    return "owner_admin";
  }
  if (
    ["project_manager", "department_manager", "account_manager"].includes(role)
  ) {
    return "project_manager";
  }
  return "team_member";
}

export async function getDashboardData(
  ctx: WorkspaceContext,
): Promise<DashboardPayload> {
  const supabase = await createClient();
  const todayIso = getLocalWorkDate();
  const lookbackStartIso = format(subDays(new Date(), 366), "yyyy-MM-dd");
  const roleTier = resolveRoleTier(ctx.role);
  const isMemberOnly = roleTier === "team_member";
  const canViewFinance = hasPermission(ctx.permissions, "finance.view");
  const canViewClients =
    !isMemberOnly &&
    (hasPermission(ctx.permissions, "clients.view") ||
      hasPermission(ctx.permissions, "dashboard.projects.view"));
  const canViewApprovals = !isMemberOnly;
  const canViewActivity = !isMemberOnly;

  // Execute ALL core + permission-gated finance queries in a SINGLE parallel round-trip
  // instead of two sequential waterfalls, skipping tables unused by the user's role tier.
  const emptyList = Promise.resolve({ data: [] as unknown[], error: null });

  const [
    projectsRes,
    tasksRes,
    taskAssignmentsRes,
    clientsRes,
    departmentsRes,
    approvalsRes,
    membersRes,
    attendanceRes,
    leavesRes,
    workLogsRes,
    milestonesRes,
    activitiesRes,
    invRes,
    payRes,
    expRes,
    retRes,
  ] = await withReadRetry(
    async () =>
      Promise.all([
        readOrganizationRows(
          ctx,
          supabase
            .from("projects")
            .select(
              "id, title, status, priority, client_id, manager_id, department_id, start_date, due_date, created_at",
            )
            .eq("organization_id", ctx.organizationId)
            .eq("archived", false)
            .order("created_at", { ascending: false })
            .limit(200),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("tasks")
            .select(
              "id, project_id, title, status, priority, assignee_id, reviewer_id, due_date, estimated_hours, created_at, updated_at",
            )
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(500),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("task_assignments")
            .select("task_id, assigned_user_id")
            .eq("organization_id", ctx.organizationId)
            .limit(1000),
        ),
        canViewClients
          ? readOrganizationRows(
              ctx,
              supabase
                .from("clients")
                .select("id, name, status")
                .eq("organization_id", ctx.organizationId)
                .limit(200),
            )
          : emptyList,
        readOrganizationRows(
          ctx,
          supabase
            .from("departments")
            .select("id, name")
            .eq("organization_id", ctx.organizationId)
            .limit(100),
        ),
        canViewApprovals
          ? readOrganizationRows(
              ctx,
              supabase
                .from("creative_approvals")
                .select("id, title, project_id, status, created_at")
                .eq("organization_id", ctx.organizationId)
                .order("created_at", { ascending: false })
                .limit(100),
            )
          : emptyList,
        readOrganizationRows(
          ctx,
          supabase
            .from("memberships")
            .select(
              "user_id, role, department_id, profiles(full_name, avatar_url, department_id, weekly_capacity_hours, availability_status)",
            )
            .eq("organization_id", ctx.organizationId),
        ),
        (() => {
          const q = supabase
            .from("attendance_records")
            .select(
              "id, user_id, work_date, clock_in_at, clock_out_at, worked_minutes, status, is_late, approval_status",
            )
            .eq("organization_id", ctx.organizationId)
            .gte("work_date", lookbackStartIso)
            .order("work_date", { ascending: false })
            .limit(800);
          return readOrganizationRows(
            ctx,
            isMemberOnly ? q.eq("user_id", ctx.user.id) : q,
          );
        })(),
        (() => {
          const q = supabase
            .from("leave_requests")
            .select("id, user_id, start_date, end_date, status")
            .eq("organization_id", ctx.organizationId)
            .eq("status", "approved")
            .gte("end_date", lookbackStartIso)
            .limit(200);
          return readOrganizationRows(
            ctx,
            isMemberOnly ? q.eq("user_id", ctx.user.id) : q,
          );
        })(),
        (() => {
          const q = supabase
            .from("time_entries")
            .select(
              "id, user_id, project_id, task_id, description, duration_minutes, billable, work_date, approval_status",
            )
            .eq("organization_id", ctx.organizationId)
            .gte("work_date", lookbackStartIso)
            .order("work_date", { ascending: false })
            .limit(800);
          return readOrganizationRows(
            ctx,
            isMemberOnly ? q.eq("user_id", ctx.user.id) : q,
          );
        })(),
        !isMemberOnly
          ? readOrganizationRows(
              ctx,
              supabase
                .from("milestones")
                .select("id, project_id, title, due_date, status")
                .eq("organization_id", ctx.organizationId)
                .limit(300),
            )
          : emptyList,
        canViewActivity
          ? readOrganizationRows(
              ctx,
              supabase
                .from("activity_logs")
                .select(
                  "id, actor_id, action, entity_type, entity_id, summary, created_at, profiles(full_name, avatar_url)",
                )
                .eq("organization_id", ctx.organizationId)
                .order("created_at", { ascending: false })
                .limit(25),
            )
          : emptyList,
        canViewFinance
          ? readOrganizationRows(
              ctx,
              supabase
                .from("invoices")
                .select(
                  "id, invoice_number, amount, currency, status, due_date, issued_at, created_at, clients(name)",
                )
                .eq("organization_id", ctx.organizationId)
                .order("created_at", { ascending: false })
                .limit(200),
            )
          : emptyList,
        canViewFinance
          ? readOrganizationRows(
              ctx,
              supabase
                .from("payments")
                .select("amount, paid_at, created_at")
                .eq("organization_id", ctx.organizationId)
                .limit(300),
            )
          : emptyList,
        canViewFinance
          ? readOrganizationRows(
              ctx,
              supabase
                .from("expenses")
                .select("amount, incurred_on, created_at")
                .eq("organization_id", ctx.organizationId)
                .limit(300),
            )
          : emptyList,
        canViewFinance
          ? readOrganizationRows(
              ctx,
              supabase
                .from("client_services")
                .select("monthly_fee, additional_charges, status")
                .eq("organization_id", ctx.organizationId)
                .limit(100),
            )
          : emptyList,
      ]),
    { maxAttempts: 2 },
  );

  let organizationSummary: DashboardPayload["organizationSummary"];
  if (hasOrganizationWideOwnerAccess(ctx)) {
    const [allProjects, completedProjects] = await Promise.all([
      supabase
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", ctx.organizationId),
      supabase
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", ctx.organizationId)
        .eq("status", "completed"),
    ]);
    if (allProjects.error || completedProjects.error)
      throw new Error("Unable to load organization totals.");
    organizationSummary = {
      totalUsers: (membersRes.data ?? []).length,
      totalProjects: allProjects.count ?? 0,
      completedProjects: completedProjects.count ?? 0,
      totalClients: (clientsRes.data ?? []).length,
      totalTasks: (tasksRes.data ?? []).length,
      pendingTasks: (tasksRes.data ?? []).filter(
        (t) =>
          !["completed", "done", "cancelled"].includes(
            String((t as { status: string }).status),
          ),
      ).length,
    };
  }

  const departments = (departmentsRes.data ?? []) as DashboardDepartmentRow[];
  const deptMap = Object.fromEntries(departments.map((d) => [d.id, d.name]));

  const allMembers: DashboardMemberRow[] = (
    (membersRes.data ?? []) as unknown as MemberJoin[]
  )
    .filter((m) => m.role !== "client")
    .map((m) => ({
      user_id: m.user_id,
      role: m.role,
      full_name: m.profiles?.full_name ?? "Team member",
      avatar_url: m.profiles?.avatar_url ?? null,
      department_id: m.department_id ?? null,
      department_name: m.department_id
        ? (deptMap[m.department_id] ?? null)
        : null,
      weekly_capacity_hours:
        m.profiles?.weekly_capacity_hours != null
          ? Number(m.profiles.weekly_capacity_hours)
          : null,
      availability_status: m.profiles?.availability_status ?? null,
    }));

  const rawProjects = (projectsRes.data ?? []) as DashboardProjectRow[];
  const authorizedTaskIds = ((tasksRes.data ?? []) as DashboardTaskRow[]).map(
    (t) => t.id,
  );
  const assigneesByTask = new Map<string, Set<string>>();
  const adminClient = createAdminClient();
  let effectiveAssignments = (taskAssignmentsRes.data ?? []) as Array<{
    task_id: string;
    assigned_user_id: string;
  }>;
  const isTaskAssignmentLeader = [
    "owner",
    "admin",
    "project_manager",
    "department_manager",
    "account_manager",
  ].includes(ctx.role);
  if (!isTaskAssignmentLeader && adminClient && authorizedTaskIds.length > 0) {
    const collabRes = await adminClient
      .from("task_assignments")
      .select("task_id, assigned_user_id")
      .eq("organization_id", ctx.organizationId)
      .in("task_id", authorizedTaskIds)
      .limit(1000);
    if (collabRes.data) {
      effectiveAssignments = collabRes.data as Array<{
        task_id: string;
        assigned_user_id: string;
      }>;
    }
  }
  for (const row of effectiveAssignments) {
    const tid = String(row.task_id);
    const set = assigneesByTask.get(tid) ?? new Set<string>();
    set.add(String(row.assigned_user_id));
    assigneesByTask.set(tid, set);
  }

  const completionMap = await loadAssigneeCompletionMap(
    ctx.organizationId,
    authorizedTaskIds,
  );

  const rawTasks: DashboardTaskRow[] = (
    (tasksRes.data ?? []) as DashboardTaskRow[]
  ).map((t) => {
    const set = new Set<string>(assigneesByTask.get(t.id) ?? []);
    if (t.assignee_id) set.add(t.assignee_id);
    const assigneeIds = Array.from(set);
    const perUserDone = completionMap.get(t.id);
    const completedAssigneeIds =
      t.status === "completed"
        ? assigneeIds
        : assigneeIds.filter((uid) => Boolean(perUserDone?.has(uid)));
    const myAssignmentCompleted =
      t.status === "completed" || Boolean(perUserDone?.has(ctx.user.id));
    return {
      ...t,
      assignee_ids: assigneeIds,
      completed_assignee_ids: completedAssigneeIds,
      my_assignment_completed: myAssignmentCompleted,
    };
  });

  const isAssignedToMe = (t: DashboardTaskRow) =>
    t.assignee_id === ctx.user.id ||
    (t.assignee_ids ?? []).includes(ctx.user.id);

  // Personal assigned tasks for the authenticated user across ALL roles (including Owner & Admin)
  const myTasks = rawTasks.filter(isAssignedToMe);

  // Role scoping: team_member sees their own tasks & projects they are assigned to;
  // project_manager sees managed projects or all active org projects when none are explicitly assigned as manager.
  const myProjectIds = new Set(
    rawTasks
      .filter((t) => isAssignedToMe(t) || t.reviewer_id === ctx.user.id)
      .map((t) => t.project_id),
  );
  rawProjects
    .filter((p) => p.manager_id === ctx.user.id)
    .forEach((p) => myProjectIds.add(p.id));

  const scopedProjects = isMemberOnly
    ? rawProjects.filter((p) => myProjectIds.has(p.id))
    : rawProjects;

  const scopedTasks = isMemberOnly
    ? rawTasks.filter((t) => isAssignedToMe(t) || t.reviewer_id === ctx.user.id)
    : rawTasks;

  const collaboratorIds = new Set<string>([ctx.user.id]);
  for (const t of scopedTasks) {
    if (t.assignee_id) collaboratorIds.add(t.assignee_id);
    for (const uid of t.assignee_ids ?? []) collaboratorIds.add(uid);
  }

  const scopedMembers = isMemberOnly
    ? allMembers.filter((m) => collaboratorIds.has(m.user_id))
    : allMembers;

  const memberNameMap = Object.fromEntries(
    allMembers.map((m) => [m.user_id, m.full_name]),
  );

  const memberAvatarMap = Object.fromEntries(
    allMembers.map((m) => [m.user_id, m.avatar_url ?? null]),
  );

  const activities: DashboardActivityRow[] = (
    (activitiesRes.data ?? []) as unknown as ActivityJoin[]
  ).map((a) => ({
    id: a.id,
    actor_id: a.actor_id,
    actor_name:
      a.profiles?.full_name ??
      (a.actor_id ? memberNameMap[a.actor_id] : null) ??
      "System",
    actor_avatar_url:
      a.profiles?.avatar_url ??
      (a.actor_id ? memberAvatarMap[a.actor_id] : null) ??
      null,
    action: a.action,
    entity_type: a.entity_type,
    entity_id: a.entity_id,
    summary: a.summary,
    created_at: a.created_at,
  }));

  // Compute financial metrics ONLY when the user holds finance.view permission (already fetched in parallel above)
  let finance: DashboardFinanceSummary | null = null;
  if (canViewFinance) {
    type InvRow = {
      id: string;
      invoice_number: string | null;
      amount: number | null;
      currency: string | null;
      status: string | null;
      due_date: string | null;
      issued_at?: string | null;
      created_at?: string | null;
      clients: { name?: string } | null;
    };
    type PayRow = {
      amount: number | null;
      paid_at?: string | null;
      created_at?: string | null;
    };
    type ExpRow = {
      amount: number | null;
      incurred_on?: string | null;
      created_at?: string | null;
    };
    type RetRow = {
      monthly_fee: number | null;
      additional_charges: number | null;
      status: string | null;
    };
    const invoices = (invRes.data ?? []) as unknown as InvRow[];
    const payments = (payRes.data ?? []) as unknown as PayRow[];
    const expenses = (expRes.data ?? []) as unknown as ExpRow[];
    const totalBilled = invoices.reduce((s, i) => s + Number(i.amount ?? 0), 0);
    const totalCollected = payments.reduce(
      (s, p) => s + Number(p.amount ?? 0),
      0,
    );
    const paidInvoiceCount = invoices.filter((i) => i.status === "paid").length;
    const pendingInvoiceCount = invoices.filter(
      (i) =>
        i.status !== "paid" && i.status !== "cancelled" && i.status !== "void",
    ).length;
    const totalExpenses = expenses.reduce(
      (s, e) => s + Number(e.amount ?? 0),
      0,
    );
    const activeRetainers = ((retRes.data ?? []) as unknown as RetRow[]).filter(
      (r) => r.status === "active",
    );
    const activeRetainerMrr = activeRetainers.reduce(
      (s, r) =>
        s + Number(r.monthly_fee ?? 0) + Number(r.additional_charges ?? 0),
      0,
    );

    // Aggregate real revenue vs expenses by YYYY-MM month
    const monthBuckets = new Map<
      string,
      { revenue: number; expenses: number }
    >();
    const addToMonth = (
      iso: string | null | undefined,
      field: "revenue" | "expenses",
      amt: number,
    ) => {
      const key = (iso ?? "").slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(key)) return;
      const cur = monthBuckets.get(key) ?? { revenue: 0, expenses: 0 };
      cur[field] += amt;
      monthBuckets.set(key, cur);
    };
    for (const p of payments)
      addToMonth(p.paid_at ?? p.created_at, "revenue", Number(p.amount ?? 0));
    if (payments.length === 0) {
      for (const inv of invoices) {
        if (inv.status === "paid")
          addToMonth(
            inv.issued_at ?? inv.created_at,
            "revenue",
            Number(inv.amount ?? 0),
          );
      }
    }
    for (const e of expenses)
      addToMonth(
        e.incurred_on ?? e.created_at,
        "expenses",
        Number(e.amount ?? 0),
      );
    const financeSeries = Array.from(monthBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([period, vals]) => {
        const [yr, mo] = period.split("-").map(Number);
        const dt = new Date(Date.UTC(yr, (mo || 1) - 1, 1));
        return {
          period,
          label: format(dt, "MMM yy"),
          revenue: Math.round(vals.revenue),
          expenses: Math.round(vals.expenses),
        };
      });

    // Aggregate invoice status distribution
    const statusMap = new Map<string, { count: number; amount: number }>();
    for (const inv of invoices) {
      const st = String(inv.status ?? "draft");
      const cur = statusMap.get(st) ?? { count: 0, amount: 0 };
      cur.count += 1;
      cur.amount += Number(inv.amount ?? 0);
      statusMap.set(st, cur);
    }
    const invoiceStatusBreakdown = Array.from(statusMap.entries()).map(
      ([status, v]) => ({
        status,
        label: status
          .replaceAll("_", " ")
          .replace(/^\w/, (c) => c.toUpperCase()),
        count: v.count,
        amount: Math.round(v.amount),
      }),
    );

    finance = {
      totalBilled,
      totalCollected,
      outstandingAmount: Math.max(0, totalBilled - totalCollected),
      paidInvoiceCount,
      pendingInvoiceCount,
      totalExpenses,
      activeRetainerMrr,
      activeRetainerCount: activeRetainers.length,
      netMargin: totalCollected - totalExpenses,
      recentInvoices: invoices.slice(0, 8).map((inv) => ({
        id: String(inv.id),
        invoice_number: String(inv.invoice_number ?? "INV"),
        amount: Number(inv.amount ?? 0),
        currency: String(inv.currency ?? "LKR"),
        status: String(inv.status ?? "draft"),
        due_date: inv.due_date ? String(inv.due_date) : null,
        client_name:
          (inv.clients as { name?: string } | null)?.name ?? "Client",
      })),
      financeSeries,
      invoiceStatusBreakdown,
    };
  }

  return {
    organizationName: ctx.organizationName,
    organizationSummary,
    userId: ctx.user.id,
    userFullName: ctx.user.fullName,
    role: ctx.role,
    roleTier,
    permissions: ctx.permissions,
    dashboardPreset: ctx.dashboardPreset,
    todayIso,
    fetchedAt: new Date().toISOString(),
    projects: scopedProjects,
    tasks: scopedTasks,
    myTasks,
    clients: (clientsRes.data ?? []) as DashboardClientRow[],
    departments,
    approvals: (approvalsRes.data ?? []) as DashboardApprovalRow[],
    members: scopedMembers,
    attendance: (attendanceRes.data ?? []) as DashboardAttendanceRow[],
    leaves: (leavesRes.data ?? []) as DashboardLeaveRow[],
    workLogs: (workLogsRes.data ?? []) as DashboardWorkLogRow[],
    milestones: (milestonesRes.data ?? []) as DashboardMilestoneRow[],
    activities,
    finance,
  };
}
