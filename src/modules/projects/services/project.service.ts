import { createClient } from "@/services/supabase/server";
import type { WorkspaceContext } from "@/types";
import type {
  ProjectDetailData,
  ProjectRecord,
  ProjectsPageData,
  ProjectTemplateRecord,
} from "../types/project.types";

type MemberJoin = {
  user_id: string;
  role: string;
  profiles: { full_name: string | null } | null;
};

export async function getProjectsPageData(
  ctx: WorkspaceContext
): Promise<ProjectsPageData> {
  const supabase = await createClient();

  const [projectsRes, clientsRes, deptsRes, membersRes, templatesRes] =
    await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false }),
      supabase
        .from("clients")
        .select("id, name")
        .eq("organization_id", ctx.organizationId)
        .order("name"),
      supabase
        .from("departments")
        .select("id, name")
        .eq("organization_id", ctx.organizationId)
        .order("name"),
      supabase
        .from("memberships")
        .select("user_id, role, profiles(full_name)")
        .eq("organization_id", ctx.organizationId),
      supabase
        .from("project_templates")
        .select("id, name, default_tasks")
        .eq("organization_id", ctx.organizationId),
    ]);

  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team member",
    }));

  return {
    projects: (projectsRes.data ?? []) as ProjectRecord[],
    clients: (clientsRes.data ?? []) as { id: string; name: string }[],
    departments: (deptsRes.data ?? []) as { id: string; name: string }[],
    members,
    templates: (templatesRes.data ?? []) as ProjectTemplateRecord[],
  };
}

export async function getProjectDetailData(
  ctx: WorkspaceContext,
  projectId: string
): Promise<ProjectDetailData | null> {
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select("*, clients(name)")
    .eq("id", projectId)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();

  if (!project) return null;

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
      .order("created_at", { ascending: false }),
    supabase
      .from("milestones")
      .select("id, title, due_date, status")
      .eq("project_id", projectId)
      .order("due_date"),
    supabase
      .from("project_files")
      .select("id, file_name, mime_type")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
    supabase
      .from("comments")
      .select("id, body, created_at, profiles(full_name)")
      .eq("entity_type", "project")
      .eq("entity_id", projectId)
      .order("created_at", { ascending: false }),
    supabase
      .from("project_members")
      .select("id, project_role, profiles(full_name, job_title)")
      .eq("project_id", projectId),
    supabase
      .from("memberships")
      .select("user_id, role, profiles(full_name)")
      .eq("organization_id", ctx.organizationId),
    supabase.from("invoices").select("amount").eq("project_id", projectId),
    supabase.from("expenses").select("amount").eq("project_id", projectId),
  ]);

  type CommentJoin = {
    id: string;
    body: string;
    created_at: string;
    profiles: { full_name: string | null } | null;
  };
  type ProjectMemberJoin = {
    id: string;
    project_role: string;
    profiles: { full_name: string | null; job_title: string | null } | null;
  };

  const orgMembers = ((orgMembersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team member",
    }));

  return {
    project: {
      ...(project as ProjectRecord),
      client_name: (project.clients as { name?: string } | null)?.name ?? null,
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
    projectMembers: (
      (membersRes.data ?? []) as unknown as ProjectMemberJoin[]
    ).map((pm) => ({
      id: pm.id,
      project_role: pm.project_role,
      full_name: pm.profiles?.full_name ?? "Member",
      job_title: pm.profiles?.job_title ?? null,
    })),
    orgMembers,
    totalInvoiced: (invoicesRes.data ?? []).reduce(
      (sum, row) => sum + Number(row.amount ?? 0),
      0
    ),
    totalExpenses: (expensesRes.data ?? []).reduce(
      (sum, row) => sum + Number(row.amount ?? 0),
      0
    ),
  };
}
