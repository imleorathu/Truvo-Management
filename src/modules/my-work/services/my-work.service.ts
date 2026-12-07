import { createClient } from "@/services/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import {
  loadAssigneeCompletionMap,
  loadAssigneeInProgressMap,
  resolveAssigneeStatus,
} from "./assignment-completion";
import type { WorkspaceContext } from "@/types";
import type {
  ChecklistCommentRecord,
  ChecklistProgressSummary,
  MyWorkChecklistItem,
  MyWorkTask,
} from "../types/my-work.types";

export function computeChecklistProgress(
  items: { isCompleted: boolean }[],
): ChecklistProgressSummary {
  const totalCount = items.length;
  const completedCount = items.filter((i) => i.isCompleted).length;
  const remainingCount = Math.max(0, totalCount - completedCount);
  const percentage =
    totalCount === 0 ? 100 : Math.round((completedCount / totalCount) * 100);
  return {
    completedCount,
    totalCount,
    remainingCount,
    percentage,
    allCompleted: totalCount === 0 || remainingCount === 0,
  };
}

/**
 * Loads ONLY tasks assigned to the authenticated user (via tasks.assignee_id or task_assignments)
 * across ALL roles — including Owner and Admin — with NO role exceptions.
 * Also attaches all collaborators assigned to each shared task, original checklist items,
 * per-user completion states, comment histories, and live database-calculated progress.
 */
export async function getMyWorkTasks(
  ctx: WorkspaceContext,
): Promise<MyWorkTask[]> {
  const supabase = await createClient();

  const [assignmentsRes, directTasksRes, projectsRes, membersRes] =
    await Promise.all([
      supabase
        .from("task_assignments")
        .select("task_id")
        .eq("organization_id", ctx.organizationId)
        .eq("assigned_user_id", ctx.user.id),
      supabase
        .from("tasks")
        .select(
          "id, project_id, title, description, status, priority, due_date, assignee_id, created_at, completed_at, completed_by",
        )
        .eq("organization_id", ctx.organizationId)
        .eq("assignee_id", ctx.user.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("projects")
        .select("id, title")
        .eq("organization_id", ctx.organizationId),
      supabase
        .from("memberships")
        .select("user_id, profiles(full_name, avatar_url)")
        .eq("organization_id", ctx.organizationId),
    ]);

  const assignedTaskIds = new Set<string>(
    (assignmentsRes.data ?? []).map((r) => String(r.task_id)),
  );
  const directTasks = directTasksRes.data ?? [];
  for (const t of directTasks) {
    assignedTaskIds.add(String(t.id));
  }

  // Fetch any tasks linked solely through task_assignments (multi-assignee support)
  const directIds = new Set(directTasks.map((t) => String(t.id)));
  const extraIds = Array.from(assignedTaskIds).filter(
    (id) => !directIds.has(id),
  );

  let allTasks = [...directTasks];
  if (extraIds.length > 0) {
    const { data: extraTasks } = await supabase
      .from("tasks")
      .select(
        "id, project_id, title, description, status, priority, due_date, assignee_id, created_at, completed_at, completed_by",
      )
      .eq("organization_id", ctx.organizationId)
      .in("id", extraIds)
      .order("created_at", { ascending: false });
    if (extraTasks?.length) {
      allTasks = [...allTasks, ...extraTasks];
    }
  }

  if (allTasks.length === 0) return [];

  const taskIds = allTasks.map((t) => String(t.id));
  const projectMap = new Map<string, string>(
    (projectsRes.data ?? []).map((p) => [String(p.id), String(p.title)]),
  );
  const avatarMap = new Map<string, string | null>();
  const nameMap = new Map<string, string>();
  for (const m of (membersRes.data ?? []) as unknown as Array<{
    user_id: string;
    profiles: { full_name: string | null; avatar_url: string | null } | null;
  }>) {
    avatarMap.set(m.user_id, m.profiles?.avatar_url ?? null);
    nameMap.set(m.user_id, m.profiles?.full_name ?? "Team Member");
  }

  const [
    checklistsRes,
    completionsRes,
    commentsRes,
    allTaskAssigneesRes,
    assigneeCompletionMap,
    assigneeInProgressMap,
  ] = await Promise.all([
    supabase
      .from("task_checklists")
      .select("id, task_id, title, completed, position, created_at")
      .eq("organization_id", ctx.organizationId)
      .in("task_id", taskIds)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("task_checklist_completions")
      .select(
        "id, checklist_item_id, task_id, assigned_user_id, is_completed, completed_by, completed_at, updated_at",
      )
      .eq("organization_id", ctx.organizationId)
      .eq("assigned_user_id", ctx.user.id)
      .in("task_id", taskIds),
    supabase
      .from("task_checklist_comments")
      .select(
        "id, checklist_item_id, task_id, assigned_user_id, author_user_id, action_type, comment_text, created_at",
      )
      .eq("organization_id", ctx.organizationId)
      .eq("assigned_user_id", ctx.user.id)
      .in("task_id", taskIds)
      .order("created_at", { ascending: false }),
    (createAdminClient() ?? supabase)
      .from("task_assignments")
      .select("task_id, assigned_user_id")
      .eq("organization_id", ctx.organizationId)
      .in("task_id", taskIds),
    loadAssigneeCompletionMap(ctx.organizationId, taskIds),
    loadAssigneeInProgressMap(ctx.organizationId, taskIds),
  ]);

  const assigneesByTask = new Map<string, Set<string>>();
  for (const row of allTaskAssigneesRes.data ?? []) {
    const tid = String(row.task_id);
    const set = assigneesByTask.get(tid) ?? new Set<string>();
    set.add(String(row.assigned_user_id));
    assigneesByTask.set(tid, set);
  }

  const completionByItem = new Map<
    string,
    {
      is_completed: boolean;
      completed_by: string | null;
      completed_at: string | null;
    }
  >();
  for (const row of completionsRes.data ?? []) {
    completionByItem.set(String(row.checklist_item_id), {
      is_completed: Boolean(row.is_completed),
      completed_by: row.completed_by ? String(row.completed_by) : null,
      completed_at: row.completed_at ? String(row.completed_at) : null,
    });
  }

  const commentsByItem = new Map<string, ChecklistCommentRecord[]>();
  for (const c of commentsRes.data ?? []) {
    const itemId = String(c.checklist_item_id);
    const list = commentsByItem.get(itemId) ?? [];
    list.push({
      id: String(c.id),
      checklistItemId: itemId,
      taskId: String(c.task_id),
      assignedUserId: String(c.assigned_user_id),
      authorUserId: String(c.author_user_id),
      authorAvatarUrl: avatarMap.get(String(c.author_user_id)) ?? null,
      authorName: nameMap.get(String(c.author_user_id)) ?? "Team Member",
      actionType:
        (c.action_type as "completed" | "reopened" | "comment") ?? "completed",
      commentText: String(c.comment_text),
      createdAt: String(c.created_at),
    });
    commentsByItem.set(itemId, list);
  }

  const checklistsByTask = new Map<string, MyWorkChecklistItem[]>();
  for (const item of checklistsRes.data ?? []) {
    const taskId = String(item.task_id);
    const itemId = String(item.id);
    const comp = completionByItem.get(itemId);
    const list = checklistsByTask.get(taskId) ?? [];
    list.push({
      id: itemId,
      taskId,
      title: String(item.title),
      position: Number(item.position ?? 0),
      isCompleted: comp ? comp.is_completed : false,
      completedBy: comp?.completed_by ?? null,
      completedByName: comp?.completed_by
        ? (nameMap.get(comp.completed_by) ?? "Team Member")
        : null,
      completedAt: comp?.completed_at ?? null,
      comments: commentsByItem.get(itemId) ?? [],
    });
    checklistsByTask.set(taskId, list);
  }

  return allTasks.map((t) => {
    const taskId = String(t.id);
    const taskStatus = String(t.status);
    const checklist = checklistsByTask.get(taskId) ?? [];
    const progress = computeChecklistProgress(checklist);
    const collabSet = new Set<string>(assigneesByTask.get(taskId) ?? []);
    if (t.assignee_id) collabSet.add(String(t.assignee_id));
    const perUserDone = assigneeCompletionMap.get(taskId);

    const totalAssignees = Math.max(1, collabSet.size);
    const inProgUsers = assigneeInProgressMap.get(taskId);
    const assignees = Array.from(collabSet).map((uid) => {
      const doneRec = perUserDone?.get(uid);
      const status = resolveAssigneeStatus({
        taskStatus,
        userCompletedAt: doneRec?.completedAt ?? null,
        userChecklistCompletedCount:
          uid === ctx.user.id
            ? progress.completedCount
            : inProgUsers?.has(uid)
              ? 1
              : 0,
        totalAssignees,
      });
      return {
        id: uid,
        name: nameMap.get(uid) ?? "Team Member",
        avatarUrl: avatarMap.get(uid) ?? null,
        status,
        completedAt:
          doneRec?.completedAt ??
          (totalAssignees <= 1 && taskStatus === "completed" && t.completed_at
            ? String(t.completed_at)
            : null),
      };
    });

    const completedAssigneesCount = assignees.filter(
      (a) => a.status === "completed",
    ).length;
    const totalAssigneesCount = Math.max(1, assignees.length);
    const myEntry = assignees.find((a) => a.id === ctx.user.id);
    const myAssignmentStatus =
      myEntry?.status ??
      resolveAssigneeStatus({
        taskStatus,
        userCompletedAt: perUserDone?.get(ctx.user.id)?.completedAt ?? null,
        userChecklistCompletedCount: progress.completedCount,
        totalAssignees: totalAssigneesCount,
      });
    const myCompletedAt =
      myEntry?.completedAt ??
      perUserDone?.get(ctx.user.id)?.completedAt ??
      (totalAssigneesCount <= 1 && taskStatus === "completed" && t.completed_at
        ? String(t.completed_at)
        : null);

    return {
      id: taskId,
      projectId: String(t.project_id),
      projectTitle: projectMap.get(String(t.project_id)) ?? "Workspace Project",
      title: String(t.title),
      description: t.description ? String(t.description) : null,
      status: taskStatus,
      myAssignmentStatus,
      myCompletedAt,
      completedAssigneesCount,
      totalAssigneesCount,
      priority: String(t.priority),
      dueDate: t.due_date ? String(t.due_date) : null,
      createdAt: String(t.created_at),
      completedAt: t.completed_at ? String(t.completed_at) : null,
      completedBy: t.completed_by ? String(t.completed_by) : null,
      checklist,
      progress,
      assignees,
    };
  });
}
