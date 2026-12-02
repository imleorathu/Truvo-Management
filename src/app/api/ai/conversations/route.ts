import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";

const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

/**
 * GET /api/ai/conversations
 * Lists the authenticated user's private AI conversations within their organization.
 */
export async function GET(request: Request) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const denied = enforceApiPermission(ctx, "ai.view");
  if (denied) return denied;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const limitRaw = Number(url.searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 100) : 50;

  const supabase = await createClient();
  let query = supabase
    .from("ai_conversations")
    .select("id, title, created_at, updated_at")
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (q) {
    query = query.ilike("title", `%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Unable to load conversations." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { conversations: data ?? [] },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}

/**
 * POST /api/ai/conversations
 * Creates a new private conversation for the authenticated user.
 */
export async function POST(request: Request) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const denied = enforceApiPermission(ctx, "ai.view");
  if (denied) return denied;

  const body = await request.json().catch(() => ({}));
  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid conversation title." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_conversations")
    .insert({
      organization_id: ctx.organizationId,
      user_id: ctx.user.id,
      title: parsed.data.title ?? "New Conversation",
      messages: [],
    })
    .select("id, title, created_at, updated_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Unable to create conversation." },
      { status: 500 }
    );
  }

  return NextResponse.json({ conversation: data }, { status: 201 });
}
