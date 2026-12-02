import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/services/supabase/server";
import type { WorkspaceContext } from "@/types";
import type { WorkLogEntry, WorkLogsPageData } from "../types/work-log.types";

type EntryJoin = {
  user_id: string;
  id: string;
  description: string | null;
  duration_minutes: number;
  billable: boolean;
  work_date: string;
  is_running: boolean;
  started_at: string | null;
  approval_status: string;
  project_id: string | null;
  projects: { title: string | null } | null;
  tasks: { title: string | null } | null;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
};

export async function getWorkLogsPageData(
  ctx: WorkspaceContext,
): Promise<WorkLogsPageData> {
  const supabase = await createClient();

  const [entriesRes, projectsRes, tasksRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("time_entries")
        .select(
          "*, projects(title), tasks(title), profiles(full_name, avatar_url)",
        )
        .eq("organization_id", ctx.organizationId)
        .order("work_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(150),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("projects")
        .select("id, title")
        .eq("organization_id", ctx.organizationId)
        .order("title"),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("tasks")
        .select("id, title")
        .eq("organization_id", ctx.organizationId)
        .order("title"),
    ),
  ]);

  const entries: WorkLogEntry[] = (
    (entriesRes.data ?? []) as unknown as EntryJoin[]
  ).map((e) => ({
    id: e.id,
    user_id: e.user_id,
    description: e.description,
    duration_minutes: Number(e.duration_minutes ?? 0),
    billable: Boolean(e.billable),
    work_date: e.work_date,
    is_running: Boolean(e.is_running),
    started_at: e.started_at,
    approval_status: e.approval_status,
    project_id: e.project_id,
    project_title: e.projects?.title ?? null,
    task_title: e.tasks?.title ?? null,
    user_avatar_url: e.profiles?.avatar_url ?? null,
    user_name: e.profiles?.full_name ?? "Team member",
  }));

  return {
    entries,
    projects: (projectsRes.data ?? []) as { id: string; title: string }[],
    tasks: (tasksRes.data ?? []) as { id: string; title: string }[],
    canApprove: [
      "owner",
      "admin",
      "project_manager",
      "department_manager",
    ].includes(ctx.role),
  };
}
