import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/services/supabase/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";

export async function POST(
  request: Request,
  context: { params: Promise<{ taskId: string; itemId: string }> }
) {
  try {
    const { taskId, itemId } = await context.params;
    const ctx = await getWorkspaceContext();
    const supabase = await createClient();

    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      comment?: string;
    };

    const action = body.action === "reopened" ? "reopened" : "completed";
    const comment = typeof body.comment === "string" ? body.comment.trim() : "";

    if (action === "completed" && !comment) {
      return NextResponse.json(
        { error: "Please enter a comment describing what you completed." },
        { status: 400 }
      );
    }

    if (comment.length > 2000) {
      return NextResponse.json(
        { error: "Comment must be 2,000 characters or fewer." },
        { status: 400 }
      );
    }

    // Verify task belongs to org and user is assigned to this task
    const [{ data: task }, { data: assignment }] = await Promise.all([
      supabase
        .from("tasks")
        .select("id, title, project_id, assignee_id, status")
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
        { error: "Only the assigned user can complete checklist items for this task." },
        { status: 403 }
      );
    }

    // Execute atomic DB transaction (saves comment + updates completion together)
    const { data: rpcResult, error: rpcError } = await supabase.rpc(
      "submit_checklist_item_action",
      {
        p_org_id: ctx.organizationId,
        p_task_id: taskId,
        p_checklist_item_id: itemId,
        p_user_id: ctx.user.id,
        p_action: action,
        p_comment_text: comment,
      }
    );

    if (rpcError) {
      return NextResponse.json(
        { error: rpcError.message || "Unable to complete this checklist item. Please try again." },
        { status: 400 }
      );
    }

    // Move task automatically from todo/backlog to in_progress on first checklist execution
    if (
      action === "completed" &&
      (task.status === "todo" || task.status === "backlog")
    ) {
      await supabase
        .from("tasks")
        .update({ status: "in_progress" })
        .eq("id", taskId)
        .eq("organization_id", ctx.organizationId);
    }

    // Record audit activity
    const { data: itemRow } = await supabase
      .from("task_checklists")
      .select("title")
      .eq("id", itemId)
      .maybeSingle();

    await supabase.from("activity_logs").insert({
      organization_id: ctx.organizationId,
      actor_id: ctx.user.id,
      action:
        action === "completed"
          ? "checklist.item_completed"
          : "checklist.item_reopened",
      entity_type: "tasks",
      entity_id: taskId,
      summary:
        action === "completed"
          ? `Completed checklist item "${itemRow?.title ?? "Item"}" on "${task.title}"`
          : `Reopened checklist item "${itemRow?.title ?? "Item"}" on "${task.title}"`,
    });

    revalidatePath("/my-work");
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    if (task.project_id) revalidatePath(`/projects/${task.project_id}`);

    const parsed = (rpcResult ?? {}) as {
      completionId?: string;
      commentId?: string;
      isCompleted?: boolean;
      timestamp?: string;
      commentText?: string;
    };

    return NextResponse.json({
      success: true,
      completionId: parsed.completionId ?? null,
      commentId: parsed.commentId ?? null,
      isCompleted: Boolean(parsed.isCompleted),
      timestamp: parsed.timestamp ?? new Date().toISOString(),
      commentText: parsed.commentText ?? comment,
      authorName: ctx.user.fullName,
      authorUserId: ctx.user.id,
      actionType: action,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to complete this checklist item. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
