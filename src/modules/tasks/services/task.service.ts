import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/services/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import {
  loadAssigneeCompletionMap,
  loadAssigneeInProgressMap,
  resolveCompletedAssigneeIds,
} from "@/modules/my-work/services/assignment-completion";
import type { WorkspaceContext } from "@/types";
import type {
  TaskChecklistCommentItem,
  TaskChecklistCompletionItem,
  TaskChecklistItem,
  TaskRecord,
  TasksPageData,
} from "../types/task.types";

type MemberJoin = {
  user_id: string;
  role: string;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
};

type CommentJoin = {
  user_id: string | null;
  id: string;
  entity_id: string;
  body: string;
  created_at: string;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
};

export async function getTasksPageData(
  ctx: WorkspaceContext,
): Promise<TasksPageData> {
  const supabase = await createClient();

  const [
    tasksRes,
    taskAssignmentsRes,
    projectsRes,
    membersRes,
    checkRes,
    completionsRes,
    checkCommentsRes,
    commentsRes,
  ] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("tasks")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false })
        .limit(300),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("task_assignments")
        .select("task_id, assigned_user_id")
        .eq("organization_id", ctx.organizationId)
        .limit(1000),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("projects")
        .select("id, title")
        .eq("organization_id", ctx.organizationId)
        .eq("archived", false)
        .order("title"),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("memberships")
        .select("user_id, role, profiles(full_name, avatar_url)")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("task_checklists")
        .select("id, task_id, title, completed")
        .eq("organization_id", ctx.organizationId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true })
        .limit(500),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("task_checklist_completions")
        .select(
          "id, checklist_item_id, task_id, assigned_user_id, is_completed, completed_by, completed_at",
        )
        .eq("organization_id", ctx.organizationId)
        .limit(1000),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("task_checklist_comments")
        .select(
          "id, checklist_item_id, task_id, assigned_user_id, author_user_id, action_type, comment_text, created_at",
        )
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false })
        .limit(1000),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("comments")
        .select(
          "id, user_id, entity_id, body, created_at, profiles(full_name, avatar_url)",
        )
        .eq("organization_id", ctx.organizationId)
        .eq("entity_type", "task")
        .order("created_at", { ascending: false })
        .limit(200),
    ),
  ]);

  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team member",
      role: m.role,
      avatarUrl: m.profiles?.avatar_url ?? null,
    }));

  const rawTasks = (tasksRes.data ?? []) as TaskRecord[];
  const authorizedTaskIds = rawTasks.map((t) => t.id);
  let effectiveAssignments = (taskAssignmentsRes.data ?? []) as Array<{
    task_id: string;
    assigned_user_id: string;
  }>;
  const adminClient = createAdminClient();
  if (
    !["owner", "admin", "project_manager", "department_manager", "account_manager"].includes(
      ctx.role,
    ) &&
    adminClient &&
    authorizedTaskIds.length > 0
  ) {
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

  const assigneesByTask = new Map<string, Set<string>>();
  for (const row of effectiveAssignments) {
    const tid = String(row.task_id);
    const set = assigneesByTask.get(tid) ?? new Set<string>();
    set.add(String(row.assigned_user_id));
    assigneesByTask.set(tid, set);
  }

  const [completionMap, inProgMap] = await Promise.all([
    loadAssigneeCompletionMap(ctx.organizationId, authorizedTaskIds),
    loadAssigneeInProgressMap(ctx.organizationId, authorizedTaskIds),
  ]);

  const tasksWithAssignees = rawTasks.map((t) => {
    const set = new Set<string>(assigneesByTask.get(t.id) ?? []);
    if (t.assignee_id) set.add(t.assignee_id);
    const assigneeIds = Array.from(set);
    const perUserDone = completionMap.get(t.id);
    const completedAssigneeIds = resolveCompletedAssigneeIds({
      taskStatus: t.status,
      assigneeIds,
      perUserDone,
    });
    const doneSet = new Set(completedAssigneeIds);
    const inProgSet = inProgMap.get(t.id);
    const inProgressAssigneeIds = assigneeIds.filter(
      (uid) => !doneSet.has(uid) && Boolean(inProgSet?.has(uid)),
    );
    return {
      ...t,
      assignee_ids: assigneeIds,
      completed_assignee_ids: completedAssigneeIds,
      in_progress_assignee_ids: inProgressAssigneeIds,
    };
  });

  const avatarById = new Map(members.map((m) => [m.id, m.avatarUrl]));
  const nameById = new Map(members.map((m) => [m.id, m.name]));

  const comments = ((commentsRes.data ?? []) as unknown as CommentJoin[]).map(
    (c) => ({
      id: c.id,
      entity_id: c.entity_id,
      body: c.body,
      created_at: c.created_at,
      author_user_id: c.user_id,
      author_avatar_url: c.profiles?.avatar_url ?? null,
      author_name: c.profiles?.full_name ?? "Team member",
    }),
  );

  const checklistComments: TaskChecklistCommentItem[] = (
    checkCommentsRes.data ?? []
  ).map((c) => ({
    id: String(c.id),
    checklist_item_id: String(c.checklist_item_id),
    task_id: String(c.task_id),
    assigned_user_id: String(c.assigned_user_id),
    author_user_id: String(c.author_user_id),
    author_avatar_url: avatarById.get(String(c.author_user_id)) ?? null,
    author_name: nameById.get(String(c.author_user_id)) ?? "Team member",
    action_type: String(c.action_type ?? "completed"),
    comment_text: String(c.comment_text ?? ""),
    created_at: String(c.created_at),
  }));

  return {
    tasks: tasksWithAssignees,
    projects: (projectsRes.data ?? []) as { id: string; title: string }[],
    members,
    checklists: (checkRes.data ?? []) as TaskChecklistItem[],
    checklistCompletions: (completionsRes.data ??
      []) as TaskChecklistCompletionItem[],
    checklistComments,
    comments,
  };
}
