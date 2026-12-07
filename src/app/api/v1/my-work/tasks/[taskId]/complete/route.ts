import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/services/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { loadAssigneeCompletionMap } from "@/modules/my-work/services/assignment-completion";

export async function POST(
  request: Request,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const { taskId } = await context.params;
    const ctx = await getWorkspaceContext();
    const supabase = await createClient();
    const admin = createAdminClient();
    const db = admin ?? supabase;

    // Optional completion comment (for tasks without checklists or final wrap-up notes)
    const body = (await request.json().catch(() => ({}))) as {
      comment?: unknown;
    };
    const completionComment =
      typeof body?.comment === "string" ? body.comment.trim().slice(0, 2000) : "";

    // 1. Verify task & assignment on the backend (strictly scoped to organization)
    const [{ data: task }, { data: allAssignments }] = await Promise.all([
      supabase
        .from("tasks")
        .select("id, title, project_id, assignee_id, created_by, status")
        .eq("id", taskId)
        .eq("organization_id", ctx.organizationId)
        .maybeSingle(),
      db
        .from("task_assignments")
        .select("id, assigned_user_id")
        .eq("task_id", taskId)
        .eq("organization_id", ctx.organizationId),
    ]);

    if (!task) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const activeAssigneeIds = new Set<string>(
      (allAssignments ?? []).map((r) => String(r.assigned_user_id)),
    );
    if (task.assignee_id) activeAssigneeIds.add(String(task.assignee_id));

    const isAssigned = activeAssigneeIds.has(ctx.user.id);
    if (!isAssigned) {
      return NextResponse.json(
        { error: "Only an assigned user can mark their assignment as completed." },
        { status: 403 },
      );
    }

    // 2. Prevent duplicate completion for THIS user ONLY (never block other assignees on multi-assignee tasks)
    const completionMap = await loadAssigneeCompletionMap(ctx.organizationId, [
      taskId,
    ]);
    const taskCompletions = completionMap.get(taskId) ?? new Map();
    const isSoloCompleted =
      activeAssigneeIds.size <= 1 && task.status === "completed";
    if (taskCompletions.has(ctx.user.id) || isSoloCompleted) {
      return NextResponse.json(
        { error: "You have already marked your assignment as completed." },
        { status: 409 },
      );
    }

    // 3. For tasks WITH checklists, verify ALL checklist items are completed & commented by THIS user
    const [itemsRes, completionsRes, commentsRes] = await Promise.all([
      supabase
        .from("task_checklists")
        .select("id, title")
        .eq("task_id", taskId)
        .eq("organization_id", ctx.organizationId),
      supabase
        .from("task_checklist_completions")
        .select("checklist_item_id, is_completed")
        .eq("task_id", taskId)
        .eq("organization_id", ctx.organizationId)
        .eq("assigned_user_id", ctx.user.id),
      supabase
        .from("task_checklist_comments")
        .select("checklist_item_id, action_type, comment_text")
        .eq("task_id", taskId)
        .eq("organization_id", ctx.organizationId)
        .eq("assigned_user_id", ctx.user.id)
        .eq("action_type", "completed"),
    ]);

    const items = itemsRes.data ?? [];
    if (items.length > 0) {
      const completedSet = new Set(
        (completionsRes.data ?? [])
          .filter((c) => c.is_completed)
          .map((c) => String(c.checklist_item_id)),
      );
      const commentedSet = new Set(
        (commentsRes.data ?? [])
          .filter((c) => String(c.comment_text ?? "").trim().length > 0)
          .map((c) => String(c.checklist_item_id)),
      );

      const pendingItems = items.filter(
        (item) => !completedSet.has(String(item.id)),
      );
      if (pendingItems.length > 0) {
        return NextResponse.json(
          {
            error: `Complete all checklist items before marking this task as completed (${items.length - pendingItems.length}/${items.length} completed).`,
          },
          { status: 400 },
        );
      }

      const missingComments = items.filter(
        (item) => !commentedSet.has(String(item.id)),
      );
      if (missingComments.length > 0) {
        return NextResponse.json(
          {
            error:
              "Every completed checklist item must have a saved completion comment before completing the task.",
          },
          { status: 400 },
        );
      }
    }

    const completedAt = new Date().toISOString();
    const totalAssignees = Math.max(1, activeAssigneeIds.size);
    const completedUsersAfter = new Set<string>(taskCompletions.keys());
    completedUsersAfter.add(ctx.user.id);
    const completedAssigneesCount = Array.from(activeAssigneeIds).filter((uid) =>
      completedUsersAfter.has(uid),
    ).length;
    const allAssigneesCompleted = completedAssigneesCount >= totalAssignees;
    const nextTaskStatus = allAssigneesCompleted
      ? "completed"
      : task.status === "todo" || task.status === "backlog"
        ? "in_progress"
        : task.status;

    // 4. Record individual assignee completion durably in activity_logs
    const { error: logErr } = await db.from("activity_logs").insert({
      organization_id: ctx.organizationId,
      actor_id: ctx.user.id,
      action: "task.assignee_completed",
      entity_type: "tasks",
      entity_id: taskId,
      summary: `${ctx.user.fullName} completed their assignment on "${task.title}" (${completedAssigneesCount}/${totalAssignees} members completed)`,
      metadata: {
        completedAt,
        comment: completionComment || null,
        completedAssigneesCount,
        totalAssigneesCount: totalAssignees,
        checklistCount: items.length,
      },
    });
    if (logErr) {
      return NextResponse.json(
        { error: "Could not record completion status. Please try again." },
        { status: 500 },
      );
    }

    // Optional completion comment saved to task comments thread
    if (completionComment) {
      await supabase.from("comments").insert({
        organization_id: ctx.organizationId,
        entity_type: "task",
        entity_id: taskId,
        user_id: ctx.user.id,
        body: `[Completion note] ${completionComment}`,
      });
    }

    // 5. Update overall task status ONLY when ALL assignees have completed (or move to in_progress)
    const taskUpdatePayload: Record<string, unknown> = {
      status: nextTaskStatus,
    };
    if (allAssigneesCompleted) {
      taskUpdatePayload.completed_at = completedAt;
      taskUpdatePayload.completed_by = ctx.user.id;
    }

    const { error: updateError } = await db
      .from("tasks")
      .update(taskUpdatePayload)
      .eq("id", taskId)
      .eq("organization_id", ctx.organizationId);

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message || "Could not update task status." },
        { status: 500 },
      );
    }

    // 6. Notify task creator, project manager, and workspace owner(s)
    const [{ data: owners }, { data: proj }] = await Promise.all([
      db
        .from("memberships")
        .select("user_id")
        .eq("organization_id", ctx.organizationId)
        .eq("role", "owner"),
      task.project_id
        ? db
            .from("projects")
            .select("manager_id")
            .eq("id", task.project_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const recipientIds = new Set<string>();
    if (task.created_by && task.created_by !== ctx.user.id) {
      recipientIds.add(String(task.created_by));
    }
    if (proj?.manager_id && proj.manager_id !== ctx.user.id) {
      recipientIds.add(String(proj.manager_id));
    }
    for (const o of owners ?? []) {
      if (o.user_id && o.user_id !== ctx.user.id) {
        recipientIds.add(String(o.user_id));
      }
    }

    if (recipientIds.size > 0) {
      const progressNote =
        totalAssignees > 1
          ? ` (${completedAssigneesCount}/${totalAssignees} members completed)`
          : "";
      await db.from("notifications").insert(
        Array.from(recipientIds).map((uid) => ({
          organization_id: ctx.organizationId,
          user_id: uid,
          title: allAssigneesCompleted ? "Task completed" : "Member completed task",
          body: `${ctx.user.fullName} completed "${task.title}"${progressNote}.${
            completionComment ? ` Note: ${completionComment}` : ""
          }`,
        })),
      );
    }

    revalidatePath("/my-work");
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    if (task.project_id) revalidatePath(`/projects/${task.project_id}`);

    return NextResponse.json({
      success: true,
      taskId,
      status: nextTaskStatus,
      myAssignmentStatus: "completed",
      myCompletedAt: completedAt,
      completedAt: allAssigneesCompleted ? completedAt : null,
      completedBy: allAssigneesCompleted ? ctx.user.id : null,
      completedAssigneesCount,
      totalAssigneesCount: totalAssignees,
      allAssigneesCompleted,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Could not complete task.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
