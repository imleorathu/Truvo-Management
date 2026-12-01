import { createClient } from "@/services/supabase/server";
import { hasPermission } from "@/lib/rbac/permissions";
import {
  createRequestId,
  logServerError,
  withReadRetry,
} from "@/utils/reliability";
import type { WorkspaceContext } from "@/types";
import type {
  ProjectDetailData,
  ProjectMemberRecord,
  ProjectOption,
  ProjectRecord,
  ProjectsPageData,
  ProjectTemplateRecord,
} from "../types/project.types";

type MemberJoin = {
  user_id: string;
  role: string;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
    department_id: string | null;
  } | null;
};

/**
 * Authoritative project visibility predicate enforced on the backend for both
 * `/projects` listing and direct `/projects/[id]` URL access.
 */
export function canUserAccessProject(params: {
  role: string;
  userId: string;
  userDepartmentId: string | null;
  project: {
    id: string;
    manager_id: string | null;
    created_by?: string | null;
    department_id: string | null;
    client_id: string | null;
  };
  memberProjectIds: ReadonlySet<string>;
  taskProjectIds: ReadonlySet<string>;
  clientIds: ReadonlySet<string>;
}): boolean {
  const {
    role,
    userId,
    userDepartmentId,
    project,
    memberProjectIds,
    taskProjectIds,
    clientIds,
  } = params;

  if (role === "owner" || role === "admin") return true;

  if (role === "client") {
    return Boolean(project.client_id && clientIds.has(project.client_id));
  }

  if (
    project.manager_id === userId ||
    project.created_by === userId ||
    memberProjectIds.has(project.id)
  ) {
    return true;
  }

  if (role === "department_manager") {
    return Boolean(
      userDepartmentId && project.department_id === userDepartmentId
    );
  }

  if (role === "account_manager") {
    return Boolean(project.client_id && clientIds.has(project.client_id));
  }

  if (role === "member" || role === "freelancer") {
    return taskProjectIds.has(project.id);
  }

  return false;
}

async function loadUserProjectAccessScope(
  ctx: WorkspaceContext
): Promise<{
  userDepartmentId: string | null;
  memberProjectIds: Set<string>;
  taskProjectIds: Set<string>;
  clientIds: Set<string>;
}> {
  // Owners and Admins can view all organization projects — skip 4 unnecessary scope queries!
  if (ctx.role === "owner" || ctx.role === "admin") {
    return {
      userDepartmentId: null,
      memberProjectIds: new Set<string>(),
      taskProjectIds: new Set<string>(),
      clientIds: new Set<string>(),
    };
  }

  const supabase = await createClient();
  const needsDept = ctx.role === "department_manager";
  const needsMemberships = ctx.role !== "client";
  const needsTasks = ctx.role === "member" || ctx.role === "freelancer";

  const [myProfileRes, myProjectMembersRes, myTasksRes, clientLinksRes] =
    await Promise.all([
      needsDept
        ? supabase
            .from("profiles")
            .select("department_id")
            .eq("id", ctx.user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      needsMemberships
        ? supabase
            .from("project_members")
            .select("project_id")
            .eq("organization_id", ctx.organizationId)
            .eq("user_id", ctx.user.id)
        : Promise.resolve({ data: [] }),
      needsTasks
        ? supabase
            .from("tasks")
            .select("project_id")
            .eq("organization_id", ctx.organizationId)
            .or(`assignee_id.eq.${ctx.user.id},reviewer_id.eq.${ctx.user.id}`)
            .limit(300)
        : Promise.resolve({ data: [] }),
      ctx.role === "client"
        ? supabase
            .from("client_users")
            .select("client_id")
            .eq("user_id", ctx.user.id)
        : ctx.role === "account_manager"
        ? supabase
            .from("clients")
            .select("id")
            .eq("organization_id", ctx.organizationId)
            .eq("account_manager_id", ctx.user.id)
        : Promise.resolve({ data: [] }),
    ]);

  const userDepartmentId =
    (myProfileRes.data as { department_id?: string | null } | null)
      ?.department_id ?? null;

  const memberProjectIds = new Set(
    (myProjectMembersRes.data ?? []).map((r) => String(r.project_id))
  );
  const taskProjectIds = new Set(
    (myTasksRes.data ?? [])
      .filter((r) => Boolean(r.project_id))
      .map((r) => String(r.project_id))
  );
  const clientIds = new Set(
    ((clientLinksRes.data ?? []) as Array<{ client_id?: string; id?: string }>)
      .map((r) => String(r.client_id ?? r.id ?? ""))
      .filter(Boolean)
  );

  return { userDepartmentId, memberProjectIds, taskProjectIds, clientIds };
}

export async function getProjectsPageData(
  ctx: WorkspaceContext
): Promise<ProjectsPageData> {
  const requestId = createRequestId();
  const startedAt = Date.now();
  const supabase = await createClient();
  const canViewFinancials = hasPermission(
    ctx.permissions,
    "projects.financials.view"
  );
  const canCreateProject = hasPermission(ctx.permissions, "projects.create");

  const [projectsRes, clientsRes, deptsRes, membersRes, templatesRes, scope] =
    await withReadRetry(() =>
      Promise.all([
        supabase
          .from("projects")
          .select("*")
          .eq("organization_id", ctx.organizationId)
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("clients")
          .select("id, name")
          .eq("organization_id", ctx.organizationId)
          .order("name")
          .limit(200),
        supabase
          .from("departments")
          .select("id, name")
          .eq("organization_id", ctx.organizationId)
          .order("name")
          .limit(100),
        supabase
          .from("memberships")
          .select("user_id, role, profiles(full_name, avatar_url, department_id)")
          .eq("organization_id", ctx.organizationId)
          .limit(200),
        supabase
          .from("project_templates")
          .select("id, name, default_tasks")
          .eq("organization_id", ctx.organizationId)
          .limit(50),
        loadUserProjectAccessScope(ctx),
      ])
    );

  if (projectsRes.error) {
    logServerError({
      requestId,
      endpoint: "/projects",
      operation: "getProjectsPageData",
      userId: ctx.user.id,
      status: 500,
      errorCategory: "database_query",
      dbErrorCode: projectsRes.error.code,
      durationMs: Date.now() - startedAt,
      message: projectsRes.error.message,
    });
    throw new Error("Unable to load projects right now. Please try again.");
  }

  const deptMap = new Map<string, string>(
    (deptsRes.data ?? []).map((d) => [String(d.id), String(d.name)])
  );

  const members: ProjectOption[] = (
    (membersRes.data ?? []) as unknown as MemberJoin[]
  )
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team member",
      role: m.role,
      avatarUrl: m.profiles?.avatar_url ?? null,
      departmentName: m.profiles?.department_id
        ? deptMap.get(m.profiles.department_id) ?? null
        : null,
    }));

  const rawProjects = (projectsRes.data ?? []) as ProjectRecord[];
  const visibleProjects = rawProjects
    .filter((p) =>
      canUserAccessProject({
        role: ctx.role,
        userId: ctx.user.id,
        userDepartmentId: scope.userDepartmentId,
        project: p,
        memberProjectIds: scope.memberProjectIds,
        taskProjectIds: scope.taskProjectIds,
        clientIds: scope.clientIds,
      })
    )
    .map((p) => (canViewFinancials ? p : { ...p, budget: null }));

  return {
    projects: visibleProjects,
    clients: (clientsRes.data ?? []) as ProjectOption[],
    departments: (deptsRes.data ?? []) as ProjectOption[],
    members,
    templates: (templatesRes.data ?? []) as ProjectTemplateRecord[],
    canCreateProject,
    canViewFinancials,
  };
}

export async function getProjectDetailData(
  ctx: WorkspaceContext,
  projectId: string
): Promise<ProjectDetailData | null> {
  const supabase = await createClient();

  // 1. Load project + verify authorization BEFORE fetching sub-resources
  const [projectRes, scope] = await Promise.all([
    supabase
      .from("projects")
      .select("*, clients(name)")
      .eq("id", projectId)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle(),
    loadUserProjectAccessScope(ctx),
  ]);

  const project = projectRes.data as
    | (ProjectRecord & { clients?: { name?: string } | null })
    | null;
  if (!project) return null;

  const allowed = canUserAccessProject({
    role: ctx.role,
    userId: ctx.user.id,
    userDepartmentId: scope.userDepartmentId,
    project,
    memberProjectIds: scope.memberProjectIds,
    taskProjectIds: scope.taskProjectIds,
    clientIds: scope.clientIds,
  });
  if (!allowed) return null;

  const canViewFinancials = hasPermission(
    ctx.permissions,
    "projects.financials.view"
  );
  const canManageMembers =
    hasPermission(ctx.permissions, "projects.manage") ||
    project.manager_id === ctx.user.id;
  const canUpdateStatus =
    hasPermission(ctx.permissions, "projects.edit") ||
    project.manager_id === ctx.user.id;

  // 2. Load authorized project tabs; NEVER query financial tables unless permitted
  const [
    tasksRes,
    milestonesRes,
    filesRes,
    commentsRes,
    membersRes,
    orgMembersRes,
    invoicesRes,
    expensesRes,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, status, priority, due_date, estimated_hours")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("milestones")
      .select("id, title, due_date, status")
      .eq("project_id", projectId)
      .order("due_date")
      .limit(100),
    supabase
      .from("project_files")
      .select("id, file_name, mime_type")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("comments")
      .select("id, body, created_at, profiles(full_name)")
      .eq("entity_type", "project")
      .eq("entity_id", projectId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("project_members")
      .select(
        "id, user_id, project_role, created_at, profiles(full_name, job_title, avatar_url)"
      )
      .eq("project_id", projectId)
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("memberships")
      .select("user_id, role, profiles(full_name, avatar_url, department_id)")
      .eq("organization_id", ctx.organizationId)
      .limit(200),
    canViewFinancials
      ? supabase
          .from("invoices")
          .select("amount")
          .eq("project_id", projectId)
          .limit(200)
      : Promise.resolve({ data: null }),
    canViewFinancials
      ? supabase
          .from("expenses")
          .select("amount")
          .eq("project_id", projectId)
          .limit(200)
      : Promise.resolve({ data: null }),
  ]);

  type CommentJoin = {
    id: string;
    body: string;
    created_at: string;
    profiles: { full_name: string | null } | null;
  };
  type ProjectMemberJoin = {
    id: string;
    user_id: string;
    project_role: string;
    created_at: string;
    profiles: {
      full_name: string | null;
      job_title: string | null;
      avatar_url: string | null;
    } | null;
  };

  const orgMembers: ProjectOption[] = (
    (orgMembersRes.data ?? []) as unknown as MemberJoin[]
  )
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team member",
      role: m.role,
      avatarUrl: m.profiles?.avatar_url ?? null,
    }));

  const projectMembers: ProjectMemberRecord[] = (
    (membersRes.data ?? []) as unknown as ProjectMemberJoin[]
  ).map((pm) => ({
    id: pm.id,
    user_id: pm.user_id,
    project_role: pm.project_role,
    full_name: pm.profiles?.full_name ?? "Member",
    job_title: pm.profiles?.job_title ?? null,
    avatar_url: pm.profiles?.avatar_url ?? null,
    created_at: pm.created_at,
  }));

  return {
    project: {
      ...project,
      budget: canViewFinancials ? project.budget : null,
      client_name: project.clients?.name ?? null,
    },
    tasks: (tasksRes.data ?? []) as ProjectDetailData["tasks"],
    milestones: (milestonesRes.data ?? []) as ProjectDetailData["milestones"],
    files: (filesRes.data ?? []) as ProjectDetailData["files"],
    comments: ((commentsRes.data ?? []) as unknown as CommentJoin[]).map((c) => ({
      id: c.id,
      body: c.body,
      created_at: c.created_at,
      author_name: c.profiles?.full_name ?? "Team member",
    })),
    projectMembers,
    orgMembers,
    canViewFinancials,
    canManageMembers,
    canUpdateStatus,
    totalInvoiced: canViewFinancials
      ? (invoicesRes.data ?? []).reduce(
          (sum, row) => sum + Number(row.amount ?? 0),
          0
        )
      : null,
    totalExpenses: canViewFinancials
      ? (expensesRes.data ?? []).reduce(
          (sum, row) => sum + Number(row.amount ?? 0),
          0
        )
      : null,
  };
}
