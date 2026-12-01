import { createClient } from "@/services/supabase/server";
import type { WorkspaceContext } from "@/types";
import type {
  TaskChecklistItem,
  TaskRecord,
  TasksPageData,
} from "../types/task.types";

type MemberJoin = {
  user_id: string;
  role: string;
  profiles: { full_name: string | null } | null;
};

type CommentJoin = {
  id: string;
  entity_id: string;
  body: string;
  created_at: string;
  profiles: { full_name: string | null } | null;
};

export async function getTasksPageData(
  ctx: WorkspaceContext
): Promise<TasksPageData> {
  const supabase = await createClient();

  const [tasksRes, projectsRes, membersRes, checkRes, commentsRes] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("projects")
        .select("id, title")
        .eq("organization_id", ctx.organizationId)
        .eq("archived", false)
        .order("title"),
      supabase
        .from("memberships")
        .select("user_id, role, profiles(full_name)")
        .eq("organization_id", ctx.organizationId),
      supabase
        .from("task_checklists")
        .select("id, task_id, title, completed")
        .eq("organization_id", ctx.organizationId)
        .limit(500),
      supabase
        .from("comments")
        .select("id, entity_id, body, created_at, profiles(full_name)")
        .eq("organization_id", ctx.organizationId)
        .eq("entity_type", "task")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team member",
    }));

  const comments = ((commentsRes.data ?? []) as unknown as CommentJoin[]).map(
    (c) => ({
      id: c.id,
      entity_id: c.entity_id,
      body: c.body,
      created_at: c.created_at,
      author_name: c.profiles?.full_name ?? "Team member",
    })
  );

  return {
    tasks: (tasksRes.data ?? []) as TaskRecord[],
    projects: (projectsRes.data ?? []) as { id: string; title: string }[],
    members,
    checklists: (checkRes.data ?? []) as TaskChecklistItem[],
    comments,
  };
}
