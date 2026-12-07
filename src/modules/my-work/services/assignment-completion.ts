import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";

export type AssigneeCompletionRecord = {
  completedAt: string;
  comment: string | null;
};

/**
 * Loads per-assignee completion records for a batch of authorized taskIds in a SINGLE query.
 * Uses `activity_logs` (`action = 'task.assignee_completed'`) so per-member completion works
 * reliably across both current and migrated schemas with zero N+1 queries.
 */
export async function loadAssigneeCompletionMap(
  organizationId: string,
  taskIds: string[],
): Promise<Map<string, Map<string, AssigneeCompletionRecord>>> {
  const result = new Map<string, Map<string, AssigneeCompletionRecord>>();
  if (taskIds.length === 0) return result;

  const client = createAdminClient() ?? (await createClient());
  const [{ data: logRows }, { data: taskRows }] = await Promise.all([
    client
      .from("activity_logs")
      .select("entity_id, actor_id, metadata, created_at")
      .eq("organization_id", organizationId)
      .eq("entity_type", "tasks")
      .eq("action", "task.assignee_completed")
      .in("entity_id", taskIds)
      .order("created_at", { ascending: true })
      .limit(5000),
    client
      .from("tasks")
      .select("id, completed_by, completed_at")
      .eq("organization_id", organizationId)
      .in("id", taskIds)
      .not("completed_by", "is", null),
  ]);

  // Include legacy task-level completed_by records so pre-migration completions
  // are never lost when a shared task stays in_progress for remaining assignees.
  for (const t of taskRows ?? []) {
    const tid = t.id ? String(t.id) : "";
    const uid = t.completed_by ? String(t.completed_by) : "";
    if (!tid || !uid) continue;
    const byUser = result.get(tid) ?? new Map<string, AssigneeCompletionRecord>();
    if (!byUser.has(uid)) {
      byUser.set(uid, {
        completedAt: t.completed_at ? String(t.completed_at) : new Date().toISOString(),
        comment: null,
      });
    }
    result.set(tid, byUser);
  }

  for (const row of logRows ?? []) {
    const tid = row.entity_id ? String(row.entity_id) : "";
    const uid = row.actor_id ? String(row.actor_id) : "";
    if (!tid || !uid) continue;
    const meta = (row.metadata ?? {}) as {
      completedAt?: string;
      comment?: string | null;
    };
    const byUser = result.get(tid) ?? new Map<string, AssigneeCompletionRecord>();
    byUser.set(uid, {
      completedAt: meta.completedAt ?? String(row.created_at),
      comment: typeof meta.comment === "string" && meta.comment.trim() ? meta.comment.trim() : null,
    });
    result.set(tid, byUser);
  }

  return result;
}

/**
 * Loads per-assignee checklist progress (users who have started >= 1 checklist item)
 * for a batch of authorized taskIds in ONE query.
 */
export async function loadAssigneeInProgressMap(
  organizationId: string,
  taskIds: string[],
): Promise<Map<string, Set<string>>> {
  const result = new Map<string, Set<string>>();
  if (taskIds.length === 0) return result;

  const client = createAdminClient() ?? (await createClient());
  const { data } = await client
    .from("task_checklist_completions")
    .select("task_id, assigned_user_id")
    .eq("organization_id", organizationId)
    .eq("is_completed", true)
    .in("task_id", taskIds)
    .limit(5000);

  for (const row of data ?? []) {
    const tid = row.task_id ? String(row.task_id) : "";
    const uid = row.assigned_user_id ? String(row.assigned_user_id) : "";
    if (!tid || !uid) continue;
    const set = result.get(tid) ?? new Set<string>();
    set.add(uid);
    result.set(tid, set);
  }

  return result;
}

/**
 * Computes normalized per-assignee completion status strictly from THIS user's
 * own completion/checklist records.
 *
 * CRITICAL RULE:
 * - For multi-assignee tasks (totalAssignees > 1), NEVER propagate shared
 *   `tasks.status === "completed"` onto assignees who have not individually completed.
 * - For single-assignee tasks (totalAssignees <= 1), a completed task status
 *   also implies that sole assignee completed it.
 */
export function resolveAssigneeStatus({
  taskStatus,
  userCompletedAt,
  userChecklistCompletedCount,
  totalAssignees = 2,
}: {
  taskStatus: string;
  userCompletedAt?: string | null;
  userChecklistCompletedCount?: number;
  totalAssignees?: number;
}): "pending" | "in_progress" | "completed" {
  if (Boolean(userCompletedAt)) {
    return "completed";
  }
  if (totalAssignees <= 1 && taskStatus === "completed") {
    return "completed";
  }
  if ((userChecklistCompletedCount ?? 0) > 0) {
    return "in_progress";
  }
  return "pending";
}

/**
 * Returns the exact list of user IDs who have individually completed a task.
 * Never propagates shared `taskStatus === "completed"` to all members on
 * multi-assignee tasks.
 */
export function resolveCompletedAssigneeIds({
  taskStatus,
  assigneeIds,
  perUserDone,
}: {
  taskStatus: string;
  assigneeIds: string[];
  perUserDone?: Map<string, AssigneeCompletionRecord>;
}): string[] {
  if (assigneeIds.length === 0) return [];
  const explicitlyCompleted = assigneeIds.filter((uid) =>
    Boolean(perUserDone?.has(uid)),
  );
  if (assigneeIds.length === 1 && taskStatus === "completed") {
    return assigneeIds;
  }
  return explicitlyCompleted;
}
