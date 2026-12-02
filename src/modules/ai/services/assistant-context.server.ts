import { hasOrganizationWideOwnerAccess } from "@/lib/rbac/organization-visibility";
import { readOrganizationRows } from "@/services/supabase/organization-read";
import "server-only";
import { createClient } from "@/services/supabase/server";
import { hasPermission, type Permission } from "@/lib/rbac/permissions";
import type { WorkspaceContext } from "@/types";

export interface SuggestedPrompt {
  title: string;
  prompt: string;
}

/**
 * Returns role-aware suggested prompts for the AI Assistant welcome screen.
 * Financial suggestions are ONLY shown to roles with explicit `finance.view` permission.
 */
export function getRoleSuggestedPrompts(
  role: string,
  permissions: readonly Permission[],
): SuggestedPrompt[] {
  const canSeeFinance = hasPermission(permissions, "finance.view");
  const canSeeClients = hasPermission(permissions, "clients.view");

  if (role === "owner" || role === "admin") {
    const prompts: SuggestedPrompt[] = [
      {
        title: "Summarize active projects",
        prompt:
          "Summarize my active projects, their current status, and any overdue risks.",
      },
      {
        title: "Show pending tasks",
        prompt: "Show my pending and overdue tasks prioritized by urgency.",
      },
      {
        title: "Explain project performance",
        prompt:
          "Explain our current project delivery performance and bottlenecks.",
      },
      {
        title: "Create a project plan",
        prompt:
          "Help me create a structured 4-week project plan with milestones and deliverables.",
      },
      {
        title: "Summarize recent activity",
        prompt:
          "Summarize recent agency activity and pending creative approvals.",
      },
    ];
    if (canSeeFinance) {
      prompts.push({
        title: "Review billing & invoices",
        prompt:
          "Give me a concise summary of recent invoices and financial status.",
      });
    } else {
      prompts.push({
        title: "Organize team workload",
        prompt:
          "Help me organize team workload and identify potential delivery risks.",
      });
    }
    return prompts;
  }

  if (role === "project_manager" || role === "department_manager") {
    return [
      {
        title: "Summarize my active projects",
        prompt:
          "Summarize the active projects in my scope and highlight overdue risks.",
      },
      {
        title: "Show pending tasks",
        prompt: "List pending and overdue tasks I should follow up on today.",
      },
      {
        title: "Help organize workload",
        prompt: "Help me organize my team's workload for this week.",
      },
      {
        title: "Create a project plan",
        prompt:
          "Help me create a step-by-step project plan with milestones and task owners.",
      },
      {
        title: "Explain project performance",
        prompt:
          "Explain my projects' progress and any blockers requiring attention.",
      },
      {
        title: "Summarize recent activity",
        prompt: "Summarize recent workspace updates and approvals in my scope.",
      },
    ];
  }

  if (role === "finance_manager" && canSeeFinance) {
    return [
      {
        title: "Summarize invoice status",
        prompt:
          "Summarize our current invoices, pending payments, and upcoming due dates.",
      },
      {
        title: "Review project budgets",
        prompt: "Review active project budgets and highlight any budget risks.",
      },
      {
        title: "Summarize active projects",
        prompt: "Summarize active projects across the agency.",
      },
      {
        title: "Summarize recent activity",
        prompt: "Summarize recent financial and operational activity.",
      },
    ];
  }

  if (role === "account_manager" && canSeeClients) {
    return [
      {
        title: "Summarize client projects",
        prompt:
          "Summarize active projects for my clients and flag upcoming deadlines.",
      },
      {
        title: "Draft client status update",
        prompt:
          "Draft a concise weekly client status update based on active projects.",
      },
      {
        title: "Show pending approvals",
        prompt:
          "List pending creative approvals waiting on internal or client review.",
      },
      {
        title: "Create a project plan",
        prompt: "Help me outline a client onboarding and delivery plan.",
      },
    ];
  }

  // member / freelancer / fallback
  return [
    {
      title: "Show my pending tasks",
      prompt:
        "Show my pending and overdue tasks so I know what to focus on next.",
    },
    {
      title: "Help organize my workload",
      prompt:
        "Help me organize my workload and prioritize my assigned tasks today.",
    },
    {
      title: "Summarize my active projects",
      prompt: "Summarize the active projects I am assigned to.",
    },
    {
      title: "Review my recent work logs",
      prompt: "Summarize my recent work logs and time entries.",
    },
    {
      title: "Draft a progress update",
      prompt: "Help me draft a concise daily progress update for my manager.",
    },
    {
      title: "Break down a task",
      prompt:
        "Help me break a complex deliverable into clear checklist subtasks.",
    },
  ];
}

/**
 * Builds a strictly permission-scoped, server-verified snapshot of TRUVO workspace data
 * for the authenticated user. Never trusts browser-supplied role/user context and never
 * leaks financial or unrelated users' private data.
 */
export async function buildAuthorizedWorkspaceSnapshot(ctx: WorkspaceContext) {
  const supabase = await createClient();
  const orgId = ctx.organizationId;
  const userId = ctx.user.id;
  const role = ctx.role;
  const today = new Date().toISOString().slice(0, 10);

  const isExecutive = role === "owner" || role === "admin";
  const canSeeFinance = hasPermission(ctx.permissions, "finance.view");
  const canSeeClients = hasPermission(ctx.permissions, "clients.view");
  const canSeeApprovals = hasPermission(ctx.permissions, "approvals.view");
  const canSeeDepartments = hasPermission(ctx.permissions, "departments.view");

  // Determine authorized project IDs for non-executive roles
  let allowedProjectIds: string[] | null = null;
  if (!isExecutive) {
    const [memberProjectsRes, managedProjectsRes, taskProjectsRes] =
      await Promise.all([
        readOrganizationRows(
          ctx,
          supabase
            .from("project_members")
            .select("project_id")
            .eq("organization_id", orgId)
            .eq("user_id", userId)
            .eq("status", "active")
            .limit(100),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("projects")
            .select("id")
            .eq("organization_id", orgId)
            .or(`manager_id.eq.${userId},created_by.eq.${userId}`)
            .limit(100),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("tasks")
            .select("project_id")
            .eq("organization_id", orgId)
            .or(`assignee_id.eq.${userId},reviewer_id.eq.${userId}`)
            .limit(150),
        ),
      ]);

    const idSet = new Set<string>();
    for (const r of memberProjectsRes.data ?? [])
      if (r.project_id) idSet.add(String(r.project_id));
    for (const r of managedProjectsRes.data ?? [])
      if (r.id) idSet.add(String(r.id));
    for (const r of taskProjectsRes.data ?? [])
      if (r.project_id) idSet.add(String(r.project_id));
    allowedProjectIds = Array.from(idSet);
  }

  // Scope project query
  const projectCols = canSeeFinance
    ? "id, title, status, priority, due_date, budget"
    : "id, title, status, priority, due_date";
  const projectsPromise =
    allowedProjectIds === null
      ? readOrganizationRows(
          ctx,
          supabase
            .from("projects")
            .select(projectCols)
            .eq("organization_id", orgId)
            .order("updated_at", { ascending: false })
            .limit(20),
        )
      : allowedProjectIds.length > 0
        ? readOrganizationRows(
            ctx,
            supabase
              .from("projects")
              .select(projectCols)
              .eq("organization_id", orgId)
              .in("id", allowedProjectIds)
              .order("updated_at", { ascending: false })
              .limit(20),
          )
        : Promise.resolve({ data: [] });

  // Scope tasks query: members/freelancers see only their own assigned/reviewed tasks
  const tasksPromise =
    role === "member" || role === "freelancer"
      ? readOrganizationRows(
          ctx,
          supabase
            .from("tasks")
            .select("title, status, priority, due_date")
            .eq("organization_id", orgId)
            .or(`assignee_id.eq.${userId},reviewer_id.eq.${userId}`)
            .order("due_date", { ascending: true })
            .limit(30),
        )
      : isExecutive
        ? readOrganizationRows(
            ctx,
            supabase
              .from("tasks")
              .select("title, status, priority, due_date")
              .eq("organization_id", orgId)
              .order("due_date", { ascending: true })
              .limit(30),
          )
        : allowedProjectIds && allowedProjectIds.length > 0
          ? readOrganizationRows(
              ctx,
              supabase
                .from("tasks")
                .select("title, status, priority, due_date")
                .eq("organization_id", orgId)
                .in("project_id", allowedProjectIds)
                .order("due_date", { ascending: true })
                .limit(30),
            )
          : Promise.resolve({ data: [] });

  const [
    projectsRes,
    tasksRes,
    clientsRes,
    approvalsRes,
    invoicesRes,
    deptRes,
    workLogsRes,
  ] = await Promise.all([
    projectsPromise,
    tasksPromise,
    canSeeClients
      ? readOrganizationRows(
          ctx,
          supabase
            .from("clients")
            .select("name, status, industry")
            .eq("organization_id", orgId)
            .limit(20),
        )
      : Promise.resolve({ data: [] }),
    canSeeApprovals
      ? readOrganizationRows(
          ctx,
          supabase
            .from("creative_approvals")
            .select("title, status")
            .eq("organization_id", orgId)
            .limit(15),
        )
      : Promise.resolve({ data: [] }),
    canSeeFinance
      ? readOrganizationRows(
          ctx,
          supabase
            .from("invoices")
            .select("invoice_number, amount, status, due_date")
            .eq("organization_id", orgId)
            .order("created_at", { ascending: false })
            .limit(15),
        )
      : Promise.resolve({ data: [] }),
    canSeeDepartments
      ? readOrganizationRows(
          ctx,
          supabase
            .from("departments")
            .select("name, status")
            .eq("organization_id", orgId)
            .is("archived_at", null)
            .limit(20),
        )
      : Promise.resolve({ data: [] }),
    (() => {
      const query = supabase
        .from(hasOrganizationWideOwnerAccess(ctx) ? "time_entries" : "work_logs")
        .select("work_date, description, duration_minutes, billable")
        .eq("organization_id", orgId)
        .order("work_date", { ascending: false })
        .limit(10);
      return readOrganizationRows(
        ctx,
        hasOrganizationWideOwnerAccess(ctx)
          ? query
          : query.eq("user_id", userId),
      );
    })(),
  ]);

  const projects = (projectsRes.data ?? []) as unknown as Array<{
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
    budget?: number | null;
  }>;
  const tasks = (tasksRes.data ?? []) as Array<{
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
  }>;
  const clients = (clientsRes.data ?? []) as Array<{
    name: string;
    status: string;
    industry: string | null;
  }>;
  const approvals = (approvalsRes.data ?? []) as Array<{
    title: string;
    status: string;
  }>;
  const invoices = (invoicesRes.data ?? []) as Array<{
    invoice_number: string;
    amount: number;
    status: string;
    due_date: string | null;
  }>;
  const departments = (deptRes.data ?? []) as Array<{
    name: string;
    status: string;
  }>;
  const recentWorkLogs = (workLogsRes.data ?? []) as Array<{
    work_date: string;
    description: string | null;
    duration_minutes: number;
    billable: boolean;
  }>;

  const overdueTasks = tasks.filter(
    (t) => t.due_date && t.due_date < today && t.status !== "completed",
  );
  const pendingApprovals = approvals.filter((a) =>
    ["pending_internal", "pending_client", "revision_requested"].includes(
      a.status,
    ),
  );

  return {
    organization: ctx.organizationName,
    userName: ctx.user.fullName || ctx.user.email || "Workspace User",
    userRole: role,
    canSeeFinance,
    today,
    summary: {
      totalProjects: projects.length,
      activeProjects: projects.filter(
        (p) => p.status === "active" || p.status === "in_progress",
      ).length,
      totalTasks: tasks.length,
      overdueTasksCount: overdueTasks.length,
      ...(canSeeClients ? { totalClients: clients.length } : {}),
      ...(canSeeApprovals
        ? { pendingApprovalsCount: pendingApprovals.length }
        : {}),
      ...(canSeeDepartments ? { totalDepartments: departments.length } : {}),
      ...(canSeeFinance ? { invoicesCount: invoices.length } : {}),
    },
    projects: projects.slice(0, 20),
    recordScope: hasOrganizationWideOwnerAccess(ctx)
      ? "Organization-wide totals; record arrays are recent samples. Use the corresponding module to search all records."
      : "Authorized recent records",
    tasks: tasks.slice(0, 20),
    overdueTasks: overdueTasks.slice(0, 10),
    ...(canSeeApprovals
      ? { pendingApprovals: pendingApprovals.slice(0, 15) }
      : {}),
    ...(canSeeClients ? { clients: clients.slice(0, 20) } : {}),
    ...(canSeeDepartments ? { departments: departments.slice(0, 20) } : {}),
    ...(canSeeFinance ? { invoices: invoices.slice(0, 15) } : {}),
    recentWorkLogs: recentWorkLogs.slice(0, 10),
  };
}
