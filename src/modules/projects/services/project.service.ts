import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/services/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import { hasPermission } from "@/lib/rbac/permissions";
import { getLocalWorkDate } from "@/utils";
import {
  loadAssigneeCompletionMap,
  loadAssigneeInProgressMap,
  resolveCompletedAssigneeIds,
} from "@/modules/my-work/services/assignment-completion";
import { computeProjectTeamCompletion } from "./project-progress";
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
  department_id: string | null;
  user_id: string;
  role: string;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
    department_id: string | null;
  } | null;
};

import { canUserAccessProject } from "./project-access";
export { canUserAccessProject } from "./project-access";

async function loadUserProjectAccessScope(ctx: WorkspaceContext): Promise<{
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
  const needsDept = false; // Department membership never grants project access.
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
        ? readOrganizationRows(
            ctx,
            supabase
              .from("project_members")
              .select("project_id")
              .eq("organization_id", ctx.organizationId)
              .eq("user_id", ctx.user.id)
              .eq("status", "active"),
          )
        : Promise.resolve({ data: [] }),
      needsTasks
        ? readOrganizationRows(
            ctx,
            supabase
              .from("tasks")
              .select("project_id")
              .eq("organization_id", ctx.organizationId)
              .or(`assignee_id.eq.${ctx.user.id},reviewer_id.eq.${ctx.user.id}`)
              .limit(300),
          )
        : Promise.resolve({ data: [] }),
      ctx.role === "client"
        ? supabase
            .from("client_users")
            .select("client_id")
            .eq("user_id", ctx.user.id)
        : ctx.role === "account_manager"
          ? readOrganizationRows(
              ctx,
              supabase
                .from("clients")
                .select("id")
                .eq("organization_id", ctx.organizationId)
                .eq("account_manager_id", ctx.user.id),
            )
          : Promise.resolve({ data: [] }),
    ]);

  const userDepartmentId =
    (myProfileRes.data as { department_id?: string | null } | null)
      ?.department_id ?? null;

  const memberProjectIds = new Set(
    (myProjectMembersRes.data ?? []).map((r) => String(r.project_id)),
  );
  const taskProjectIds = new Set(
    (myTasksRes.data ?? [])
      .filter((r) => Boolean(r.project_id))
      .map((r) => String(r.project_id)),
  );
  const clientIds = new Set(
    ((clientLinksRes.data ?? []) as Array<{ client_id?: string; id?: string }>)
      .map((r) => String(r.client_id ?? r.id ?? ""))
      .filter(Boolean),
  );

  return { userDepartmentId, memberProjectIds, taskProjectIds, clientIds };
}

export async function getProjectsPageData(
  ctx: WorkspaceContext,
): Promise<ProjectsPageData> {
  const requestId = createRequestId();
  const startedAt = Date.now();
  const supabase = await createClient();
  const canViewFinancials = hasPermission(
    ctx.permissions,
    "projects.financials.view",
  );
  const canCreateProject = hasPermission(ctx.permissions, "projects.create");

  const [projectsRes, clientsRes, deptsRes, membersRes, templatesRes, scope] =
    await withReadRetry(() =>
      Promise.all([
        readOrganizationRows(
          ctx,
          supabase
            .from("projects")
            .select("*")
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(200),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("clients")
            .select("id, name")
            .eq("organization_id", ctx.organizationId)
            .order("name")
            .limit(200),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("departments")
            .select("id, name")
            .is("archived_at", null)
            .eq("organization_id", ctx.organizationId)
            .order("name")
            .limit(100),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("memberships")
            .select(
              "user_id, role, department_id, profiles(full_name, avatar_url, department_id)",
            )
            .eq("organization_id", ctx.organizationId)
            .limit(200),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("project_templates")
            .select("id, name, default_tasks")
            .eq("organization_id", ctx.organizationId)
            .limit(50),
        ),
        loadUserProjectAccessScope(ctx),
      ]),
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
    (deptsRes.data ?? []).map((d) => [String(d.id), String(d.name)]),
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
      departmentName: m.department_id
        ? (deptMap.get(m.department_id) ?? null)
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
      }),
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

type ProjectMemberJoin = {
  id: string;
  user_id: string;
  project_role: string;
  status?: string | null;
  created_at: string;
  profiles: {
    full_name: string | null;
    job_title: string | null;
    avatar_url: string | null;
  } | null;
};

async function fetchAuthorizedMemberEmails(
  userIds: string[],
): Promise<Map<string, string>> {
  const emailMap = new Map<string, string>();
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return emailMap;

  try {
    const admin = createAdminClient();
    const idSet = new Set(uniqueIds);
    const { data: listed, error: listErr } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (!listErr && listed?.users) {
      for (const u of listed.users) {
        if (idSet.has(u.id) && u.email) {
          emailMap.set(u.id, u.email);
        }
      }
    }
    const missing = uniqueIds.filter((uid) => !emailMap.has(uid));
    for (let i = 0; i < missing.length; i += 10) {
      await Promise.all(
        missing.slice(i, i + 10).map(async (uid) => {
          const { data } = await admin.auth.admin.getUserById(uid);
          if (data?.user?.email) emailMap.set(uid, data.user.email);
        }),
      );
    }
  } catch {
    // Non-fatal: emails are optional enrichment; never break Team tab rendering
  }
  return emailMap;
}

export async function getProjectTeamMembers(
  ctx: WorkspaceContext,
  projectId: string,
): Promise<{
  allowed: boolean;
  canViewTeam: boolean;
  members: ProjectMemberRecord[];
  error: string | null;
}> {
  const supabase = await createClient();
  const [projectRes, scope] = await Promise.all([
    supabase
      .from("projects")
      .select("id, manager_id, created_by, department_id, client_id")
      .eq("id", projectId)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle(),
    loadUserProjectAccessScope(ctx),
  ]);

  if (!projectRes.data) {
    return { allowed: false, canViewTeam: false, members: [], error: null };
  }

  const allowed = canUserAccessProject({
    role: ctx.role,
    userId: ctx.user.id,
    userDepartmentId: scope.userDepartmentId,
    project: projectRes.data,
    memberProjectIds: scope.memberProjectIds,
    taskProjectIds: scope.taskProjectIds,
    clientIds: scope.clientIds,
  });
  if (!allowed) {
    return { allowed: false, canViewTeam: false, members: [], error: null };
  }

  if (ctx.role === "client") {
    return { allowed: true, canViewTeam: false, members: [], error: null };
  }

  const [membersRes, orgRolesRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("project_members")
        .select(
          "id, user_id, project_role, status, created_at, profiles!project_members_user_id_fkey(full_name, job_title, avatar_url)",
        )
        .eq("organization_id", ctx.organizationId)
        .eq("project_id", projectId)
        .eq("status", "active")
        .order("created_at", { ascending: true })
        .limit(200),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("memberships")
        .select("user_id, role")
        .eq("organization_id", ctx.organizationId)
        .limit(200),
    ),
  ]);

  if (membersRes.error) {
    logServerError({
      requestId: createRequestId(),
      endpoint: `/api/v1/projects/${projectId}/members`,
      operation: "getProjectTeamMembers",
      userId: ctx.user.id,
      status: 500,
      errorCategory: "database_query",
      dbErrorCode: membersRes.error.code,
      durationMs: 0,
      message: membersRes.error.message,
    });
    return {
      allowed: true,
      canViewTeam: true,
      members: [],
      error: "Unable to load project members. Please try again.",
    };
  }

  const roleByUser = new Map<string, string>(
    (orgRolesRes.data ?? []).map((r) => [String(r.user_id), String(r.role)]),
  );
  const rawRows = (membersRes.data ?? []) as unknown as ProjectMemberJoin[];
  const emailMap = await fetchAuthorizedMemberEmails(
    rawRows.map((pm) => pm.user_id),
  );

  const members: ProjectMemberRecord[] = rawRows.map((pm) => ({
    id: pm.id,
    user_id: pm.user_id,
    project_role: pm.project_role,
    org_role: roleByUser.get(pm.user_id) ?? null,
    email: emailMap.get(pm.user_id) ?? null,
    full_name: pm.profiles?.full_name ?? "Team member",
    job_title: pm.profiles?.job_title ?? null,
    avatar_url: pm.profiles?.avatar_url ?? null,
    created_at: pm.created_at,
  }));

  return { allowed: true, canViewTeam: true, members, error: null };
}

export async function getProjectDetailData(
  ctx: WorkspaceContext,
  projectId: string,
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
    (ProjectRecord & { clients?: { name?: string } | null }) | null;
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

  const canViewTeam = ctx.role !== "client";
  const canViewFinancials = hasPermission(
    ctx.permissions,
    "projects.financials.view",
  );
  const canManageMembers =
    canViewTeam &&
    (hasPermission(ctx.permissions, "projects.manage") ||
      project.manager_id === ctx.user.id);
  const canUpdateStatus =
    hasPermission(ctx.permissions, "projects.edit") ||
    project.manager_id === ctx.user.id;

  // 2. Load authorized project tabs; NEVER query financial or internal team tables unless permitted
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
    readOrganizationRows(ctx, supabase
      .from("tasks")
      .select("id, title, status, priority, due_date, estimated_hours, assignee_id")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(200).eq("organization_id", ctx.organizationId)),
    readOrganizationRows(ctx, supabase
      .from("milestones")
      .select("id, title, due_date, status")
      .eq("project_id", projectId)
      .order("due_date")
      .limit(100).eq("organization_id", ctx.organizationId)),
    readOrganizationRows(ctx, supabase
      .from("project_files")
      .select("id, file_name, mime_type")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(100).eq("organization_id", ctx.organizationId)),
    readOrganizationRows(ctx, supabase
      .from("comments")
      .select("id, body, created_at, profiles(full_name)")
      .eq("entity_type", "project")
      .eq("entity_id", projectId)
      .order("created_at", { ascending: false })
      .limit(100).eq("organization_id", ctx.organizationId)),
    canViewTeam
      ? readOrganizationRows(
          ctx,
          supabase
            .from("project_members")
            .select(
              "id, user_id, project_role, status, created_at, profiles!project_members_user_id_fkey(full_name, job_title, avatar_url)",
            )
            .eq("organization_id", ctx.organizationId)
            .eq("project_id", projectId)
            .eq("status", "active")
            .order("created_at", { ascending: true })
            .limit(200),
        )
      : Promise.resolve({ data: [], error: null }),
    canViewTeam
      ? readOrganizationRows(
          ctx,
          supabase
            .from("memberships")
            .select(
              "user_id, role, department_id, profiles(full_name, avatar_url, department_id)",
            )
            .eq("organization_id", ctx.organizationId)
            .limit(200),
        )
      : Promise.resolve({ data: [], error: null }),
    canViewFinancials
      ? readOrganizationRows(ctx, supabase
          .from("invoices")
          .select("amount")
          .eq("project_id", projectId)
          .limit(200).eq("organization_id", ctx.organizationId))
      : Promise.resolve({ data: null }),
    canViewFinancials
      ? readOrganizationRows(ctx, supabase
          .from("expenses")
          .select("amount")
          .eq("project_id", projectId)
          .limit(200).eq("organization_id", ctx.organizationId))
      : Promise.resolve({ data: null }),
  ]);

  type CommentJoin = {
    id: string;
    body: string;
    created_at: string;
    profiles: { full_name: string | null } | null;
  };

  let projectMembersError: string | null = null;
  if (canViewTeam && membersRes.error) {
    logServerError({
      requestId: createRequestId(),
      endpoint: `/projects/${projectId}`,
      operation: "getProjectDetailData.project_members",
      userId: ctx.user.id,
      status: 500,
      errorCategory: "database_query",
      dbErrorCode: membersRes.error.code,
      durationMs: 0,
      message: membersRes.error.message,
    });
    projectMembersError = "Unable to load project members. Please try again.";
  }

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

  const orgRoleMap = new Map<string, string>(
    orgMembers.map((m) => [m.id, m.role ?? "member"]),
  );

  const rawProjectMembers =
    canViewTeam && !membersRes.error
      ? ((membersRes.data ?? []) as unknown as ProjectMemberJoin[])
      : [];

  const memberEmails =
    canViewTeam && rawProjectMembers.length > 0
      ? await fetchAuthorizedMemberEmails(
          rawProjectMembers.map((pm) => pm.user_id),
        )
      : new Map<string, string>();

  const projectMembers: ProjectMemberRecord[] = rawProjectMembers.map((pm) => ({
    id: pm.id,
    user_id: pm.user_id,
    project_role: pm.project_role,
    org_role: orgRoleMap.get(pm.user_id) ?? null,
    email: memberEmails.get(pm.user_id) ?? null,
    full_name: pm.profiles?.full_name ?? "Team member",
    job_title: pm.profiles?.job_title ?? null,
    avatar_url: pm.profiles?.avatar_url ?? null,
    created_at: pm.created_at,
  }));

  const rawProjectTasks = (tasksRes.data ?? []) as ProjectDetailData["tasks"];
  const projectTaskIds = rawProjectTasks.map((t) => t.id);
  const assigneesByTaskId = new Map<string, string[]>();
  const canViewTeamProgress =
    canViewTeam &&
    (["owner", "admin", "department_manager", "project_manager"].includes(
      ctx.role,
    ) ||
      project.manager_id === ctx.user.id);

  let assigneeCompletions = new Map<
    string,
    Map<string, { completedAt: string; comment: string | null }>
  >();
  let assigneeInProgress = new Map<string, Set<string>>();

  if (projectTaskIds.length > 0) {
    const [taskAssignRes, compMap, inProgMap] = await Promise.all([
      (createAdminClient() ?? supabase)
        .from("task_assignments")
        .select("task_id, assigned_user_id")
        .eq("organization_id", ctx.organizationId)
        .in("task_id", projectTaskIds)
        .limit(1000),
      loadAssigneeCompletionMap(ctx.organizationId, projectTaskIds),
      loadAssigneeInProgressMap(ctx.organizationId, projectTaskIds),
    ]);
    assigneeCompletions = compMap;
    assigneeInProgress = inProgMap;
    for (const row of taskAssignRes.data ?? []) {
      const tid = String(row.task_id);
      const uid = String(row.assigned_user_id);
      const list = assigneesByTaskId.get(tid) ?? [];
      if (!list.includes(uid)) list.push(uid);
      assigneesByTaskId.set(tid, list);
    }
  }

  const enrichedProjectTasks: ProjectDetailData["tasks"] = rawProjectTasks.map(
    (t) => {
      const list = [...(assigneesByTaskId.get(t.id) ?? [])];
      if (t.assignee_id && !list.includes(t.assignee_id)) {
        list.unshift(t.assignee_id);
      }
      const perUserDone = assigneeCompletions.get(t.id);
      const completedAssigneeIds = resolveCompletedAssigneeIds({
        taskStatus: t.status,
        assigneeIds: list,
        perUserDone,
      });
      const completedSet = new Set(completedAssigneeIds);
      const inProgSet = assigneeInProgress.get(t.id);
      const inProgressAssigneeIds = list.filter(
        (uid) => !completedSet.has(uid) && Boolean(inProgSet?.has(uid)),
      );
      return {
        ...t,
        assignee_ids: list,
        completed_assignee_ids: completedAssigneeIds,
        in_progress_assignee_ids: inProgressAssigneeIds,
      };
    },
  );

  const memberLookup = new Map(
    orgMembers.map((m) => [
      m.id,
      {
        userId: m.id,
        fullName: m.name,
        avatarUrl: m.avatarUrl ?? null,
        role: m.role ?? null,
      },
    ]),
  );

  const teamCompletion = canViewTeamProgress
    ? computeProjectTeamCompletion({
        tasks: enrichedProjectTasks,
        projectMembers: projectMembers.map((pm) => ({
          userId: pm.user_id,
          fullName: pm.full_name,
          avatarUrl: pm.avatar_url,
          role: pm.org_role ?? pm.project_role,
        })),
        memberLookup,
        assigneeCompletions,
        assigneeInProgress,
        todayIso: getLocalWorkDate(),
      })
    : null;

  return {
    project: {
      ...project,
      budget: canViewFinancials ? project.budget : null,
      client_name: project.clients?.name ?? null,
    },
    tasks: enrichedProjectTasks,
    milestones: (milestonesRes.data ?? []) as ProjectDetailData["milestones"],
    files: (filesRes.data ?? []) as ProjectDetailData["files"],
    comments: ((commentsRes.data ?? []) as unknown as CommentJoin[]).map(
      (c) => ({
        id: c.id,
        body: c.body,
        created_at: c.created_at,
        author_name: c.profiles?.full_name ?? "Team member",
      }),
    ),
    projectMembers,
    projectMembersError,
    teamCompletion,
    canViewTeamProgress,
    orgMembers,
    canViewTeam,
    canViewFinancials,
    canManageMembers,
    canUpdateStatus,
    totalInvoiced: canViewFinancials
      ? (invoicesRes.data ?? []).reduce(
          (sum, row) => sum + Number(row.amount ?? 0),
          0,
        )
      : null,
    totalExpenses: canViewFinancials
      ? (expensesRes.data ?? []).reduce(
          (sum, row) => sum + Number(row.amount ?? 0),
          0,
        )
      : null,
  };
}
