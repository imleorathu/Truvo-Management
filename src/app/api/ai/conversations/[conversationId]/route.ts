import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";

const uuidSchema = z.string().uuid();
const renameSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(120),
});

type Context = { params: Promise<{ conversationId: string }> };

/**
 * GET /api/ai/conversations/[conversationId]
 * Loads a single private conversation owned by the authenticated user.
 */
export async function GET(_request: Request, context: Context) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const denied = enforceApiPermission(ctx, "ai.view");
  if (denied) return denied;

  const { conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return NextResponse.json({ error: "Invalid conversation ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_conversations")
    .select("id, title, messages, created_at, updated_at")
    .eq("id", conversationId)
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to load conversation." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  return NextResponse.json(
    { conversation: data },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}

/**
 * PATCH /api/ai/conversations/[conversationId]
 * Renames a private conversation owned by the authenticated user.
 */
export async function PATCH(request: Request, context: Context) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const denied = enforceApiPermission(ctx, "ai.view");
  if (denied) return denied;

  const { conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return NextResponse.json({ error: "Invalid conversation ID." }, { status: 400 });
  }

  const parsed = renameSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid title." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_conversations")
    .update({ title: parsed.data.title, updated_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .select("id, title, created_at, updated_at")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to rename conversation." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  return NextResponse.json({ conversation: data });
}

/**
 * DELETE /api/ai/conversations/[conversationId]
 * Deletes a private conversation owned by the authenticated user.
 */
export async function DELETE(_request: Request, context: Context) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const denied = enforceApiPermission(ctx, "ai.view");
  if (denied) return denied;

  const { conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return NextResponse.json({ error: "Invalid conversation ID." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_conversations")
    .delete()
    .eq("id", conversationId)
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Unable to delete conversation." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true, id: data.id });
}
