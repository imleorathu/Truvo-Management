import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/services/supabase/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";

export async function POST(
  _request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await context.params;
    const ctx = await getWorkspaceContext();
    const supabase = await createClient();

    // 1. Verify task & assignment on the backend
    const [{ data: task }, { data: assignment }] = await Promise.all([
      supabase
        .from("tasks")
        .select("id, title, project_id, assignee_id, created_by, status")
        .eq("id", taskId)
        .eq("organization_id", ctx.organizationId)
        .maybeSingle(),
      supabase
        .from("task_assignments")
        .select("id")
        .eq("task_id", taskId)
        .eq("organization_id", ctx.organizationId)
        .eq("assigned_user_id", ctx.user.id)
        .maybeSingle(),
    ]);

    if (!task) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const isAssigned = task.assignee_id === ctx.user.id || Boolean(assignment);
    if (!isAssigned) {
      return NextResponse.json(
        { error: "Only an assigned user can mark this task as completed." },
        { status: 403 }
      );
    }

    if (task.status === "completed") {
      return NextResponse.json(
        { error: "This task is already marked as completed." },
        { status: 409 }
      );
    }

    // 2. Verify ALL checklist items are completed and have required comments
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
          .map((c) => String(c.checklist_item_id))
      );
      const commentedSet = new Set(
        (commentsRes.data ?? [])
          .filter((c) => String(c.comment_text ?? "").trim().length > 0)
          .map((c) => String(c.checklist_item_id))
      );

      const pendingItems = items.filter((item) => !completedSet.has(String(item.id)));
      if (pendingItems.length > 0) {
        return NextResponse.json(
          {
            error: `Complete all checklist items before marking this task as completed (${items.length - pendingItems.length}/${items.length} completed).`,
          },
          { status: 400 }
        );
      }

      const missingComments = items.filter((item) => !commentedSet.has(String(item.id)));
      if (missingComments.length > 0) {
        return NextResponse.json(
          {
            error:
              "Every completed checklist item must have a saved completion comment before completing the task.",
          },
          { status: 400 }
        );
      }
    }

    const completedAt = new Date().toISOString();

    // 3. Update task status + completion metadata
    const { error: updateError } = await supabase
      .from("tasks")
      .update({
        status: "completed",
        completed_at: completedAt,
        completed_by: ctx.user.id,
      })
      .eq("id", taskId)
      .eq("organization_id", ctx.organizationId);

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message || "Could not complete task." },
        { status: 500 }
      );
    }

    // 4. Record completion activity
    await supabase.from("activity_logs").insert({
      organization_id: ctx.organizationId,
      user_id: ctx.user.id,
      action: "task.completed",
      entity_type: "tasks",
      entity_id: taskId,
      summary: `Completed task "${task.title}" (${items.length}/${items.length} checklist items)`,
    });

    // 5. Notify task creator & workspace owner(s)
    const { data: owners } = await supabase
      .from("memberships")
      .select("user_id")
      .eq("organization_id", ctx.organizationId)
      .eq("role", "owner");

    const recipientIds = new Set<string>();
    if (task.created_by && task.created_by !== ctx.user.id) {
      recipientIds.add(String(task.created_by));
    }
    for (const o of owners ?? []) {
      if (o.user_id && o.user_id !== ctx.user.id) {
        recipientIds.add(String(o.user_id));
      }
    }

    if (recipientIds.size > 0) {
      await supabase.from("notifications").insert(
        Array.from(recipientIds).map((uid) => ({
          organization_id: ctx.organizationId,
          user_id: uid,
          title: "Task completed",
          body: `${ctx.user.fullName} completed "${task.title}"${
            items.length > 0 ? ` (${items.length}/${items.length} checklist items verified).` : "."
          }`,
        }))
      );
    }

    revalidatePath("/my-work");
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    if (task.project_id) revalidatePath(`/projects/${task.project_id}`);

    return NextResponse.json({
      success: true,
      taskId,
      status: "completed",
      completedAt,
      completedBy: ctx.user.id,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Could not complete task.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
