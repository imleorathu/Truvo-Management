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
  const { data } = await client
    .from("activity_logs")
    .select("entity_id, actor_id, metadata, created_at")
    .eq("organization_id", organizationId)
    .eq("entity_type", "tasks")
    .eq("action", "task.assignee_completed")
    .in("entity_id", taskIds)
    .order("created_at", { ascending: true })
    .limit(5000);

  for (const row of data ?? []) {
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
 * Computes normalized per-assignee completion status.
 */
export function resolveAssigneeStatus({
  taskStatus,
  userCompletedAt,
  userChecklistCompletedCount,
}: {
  taskStatus: string;
  userCompletedAt?: string | null;
  userChecklistCompletedCount?: number;
}): "pending" | "in_progress" | "completed" {
  if (taskStatus === "completed" || Boolean(userCompletedAt)) {
    return "completed";
  }
  if ((userChecklistCompletedCount ?? 0) > 0 || taskStatus === "in_progress") {
    return "in_progress";
  }
  return "pending";
}
