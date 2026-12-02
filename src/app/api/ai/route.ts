import { NextResponse } from "next/server";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";
import { buildAuthorizedWorkspaceSnapshot } from "@/modules/ai/services/assistant-context.server";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();

// Per-user sliding-window rate limiter (20 requests / 60s)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const userRateBuckets = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const timestamps = (userRateBuckets.get(userId) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX) {
    userRateBuckets.set(userId, timestamps);
    return true;
  }
  timestamps.push(now);
  userRateBuckets.set(userId, timestamps);
  return false;
}

type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

function extractTextFromUIMessage(msg: UIMessage): string {
  if (Array.isArray(msg.parts)) {
    return msg.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
      .map((p) => p.text)
      .join("")
      .trim();
  }
  const legacy = msg as unknown as { content?: string };
  return typeof legacy.content === "string" ? legacy.content.trim() : "";
}

function normalizeIncomingMessages(raw: unknown): UIMessage[] {
  if (!Array.isArray(raw)) return [];
  const normalized: UIMessage[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== "object") continue;
    const role = item.role === "assistant" ? "assistant" : "user";
    const id = typeof item.id === "string" && item.id ? item.id : `msg-${i}-${Date.now()}`;
    if (Array.isArray(item.parts)) {
      const textParts = item.parts
        .filter(
          (p): p is { type: "text"; text: string } =>
            Boolean(p) &&
            typeof p === "object" &&
            (p as { type?: string }).type === "text" &&
            typeof (p as { text?: unknown }).text === "string"
        )
        .map((p) => ({ type: "text" as const, text: p.text.slice(0, 8000) }));
      if (textParts.length > 0) {
        normalized.push({ id, role, parts: textParts });
      }
    } else if (typeof item.content === "string" && item.content.trim()) {
      normalized.push({
        id,
        role,
        parts: [{ type: "text", text: item.content.slice(0, 8000) }],
      });
    }
  }
  return normalized.slice(-24);
}

function toStoredMessages(uiMessages: UIMessage[], assistantReply: string): StoredMessage[] {
  const nowIso = new Date().toISOString();
  const stored: StoredMessage[] = uiMessages.map((m, idx) => ({
    id: m.id || `m-${idx}`,
    role: m.role === "assistant" ? "assistant" : "user",
    content: extractTextFromUIMessage(m),
    createdAt: nowIso,
  }));
  if (assistantReply.trim()) {
    stored.push({
      id: `assistant-${Date.now()}`,
      role: "assistant",
      content: assistantReply,
      createdAt: nowIso,
    });
  }
  return stored;
}

async function persistConversation(params: {
  orgId: string;
  userId: string;
  conversationId?: string;
  uiMessages: UIMessage[];
  assistantReply: string;
}): Promise<string | undefined> {
  const supabase = await createClient();
  const stored = toStoredMessages(params.uiMessages, params.assistantReply);
  const firstUserText =
    stored.find((m) => m.role === "user")?.content.slice(0, 64) ?? "New Conversation";

  if (params.conversationId && uuidSchema.safeParse(params.conversationId).success) {
    const { data: existing } = await supabase
      .from("ai_conversations")
      .select("id, title")
      .eq("id", params.conversationId)
      .eq("organization_id", params.orgId)
      .eq("user_id", params.userId)
      .maybeSingle();

    if (existing) {
      const nextTitle =
        !existing.title || existing.title === "New Conversation"
          ? firstUserText
          : existing.title;
      await supabase
        .from("ai_conversations")
        .update({
          title: nextTitle,
          messages: stored,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .eq("organization_id", params.orgId)
        .eq("user_id", params.userId);
      return existing.id;
    }
  }

  const { data: created } = await supabase
    .from("ai_conversations")
    .insert({
      organization_id: params.orgId,
      user_id: params.userId,
      title: firstUserText,
      messages: stored,
    })
    .select("id")
    .single();
  return created?.id;
}

function buildFallbackMarkdown(
  snapshot: Awaited<ReturnType<typeof buildAuthorizedWorkspaceSnapshot>>
): string {
  const lines = [
    `### Live TRUVO Workspace Snapshot (${snapshot.organization})`,
    "",
    `Hello **${snapshot.userName}** (\`${snapshot.userRole.replaceAll("_", " ")}\`). Here is your live, permission-scoped summary as of **${snapshot.today}**:`,
    "",
    `| Metric | Count |`,
    `| --- | ---: |`,
    `| Active / Total Projects | ${snapshot.summary.activeProjects} / ${snapshot.summary.totalProjects} |`,
    `| Total Tasks in Scope | ${snapshot.summary.totalTasks} |`,
    `| Overdue Tasks | ${snapshot.summary.overdueTasksCount} |`,
  ];

  if (typeof snapshot.summary.pendingApprovalsCount === "number") {
    lines.push(`| Pending Approvals | ${snapshot.summary.pendingApprovalsCount} |`);
  }
  if (typeof snapshot.summary.totalClients === "number") {
    lines.push(`| Authorized Clients | ${snapshot.summary.totalClients} |`);
  }

  if (snapshot.overdueTasks.length > 0) {
    lines.push("", "#### Overdue Tasks Requiring Attention");
    for (const t of snapshot.overdueTasks.slice(0, 5)) {
      lines.push(`- **${t.title}** — due \`${t.due_date}\` (${t.priority})`);
    }
  } else {
    lines.push("", "No overdue tasks detected in your authorized scope.");
  }

  lines.push(
    "",
    "> **Gemini Configuration Needed:** Set `GOOGLE_GENERATIVE_AI_API_KEY` in your server-side Vercel environment variables (never `NEXT_PUBLIC_*`) to enable full streaming Google Gemini responses."
  );

  return lines.join("\n");
}

export async function POST(request: Request) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  const denied = enforceApiPermission(ctx, "ai.view");
  if (denied) return denied;

  if (isRateLimited(ctx.user.id)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    messages?: unknown;
    conversationId?: string;
    id?: string;
  } | null;

  const uiMessages = normalizeIncomingMessages(body?.messages);
  if (uiMessages.length === 0) {
    return NextResponse.json(
      { error: "Invalid request. Provide at least one message." },
      { status: 400 }
    );
  }

  const rawConvId =
    typeof body?.conversationId === "string"
      ? body.conversationId
      : typeof body?.id === "string" && uuidSchema.safeParse(body.id).success
      ? body.id
      : undefined;

  const snapshot = await buildAuthorizedWorkspaceSnapshot(ctx);

  // Ensure a conversation row exists upfront so we can return X-Conversation-Id in stream headers
  let activeConversationId = rawConvId;
  if (!activeConversationId || !uuidSchema.safeParse(activeConversationId).success) {
    activeConversationId = await persistConversation({
      orgId: ctx.organizationId,
      userId: ctx.user.id,
      uiMessages,
      assistantReply: "",
    });
  }

  const geminiKey = (
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ??
    process.env.GEMINI_API_KEY ??
    ""
  ).trim();

  // Graceful streaming fallback if server-side Gemini key is not configured yet
  if (!geminiKey) {
    const fallbackText = buildFallbackMarkdown(snapshot);
    await persistConversation({
      orgId: ctx.organizationId,
      userId: ctx.user.id,
      conversationId: activeConversationId,
      uiMessages,
      assistantReply: fallbackText,
    });

    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        const textId = `fallback-${Date.now()}`;
        writer.write({ type: "text-start", id: textId });
        const chunks = fallbackText.split(/(?<=\n)/);
        for (const chunk of chunks) {
          writer.write({ type: "text-delta", id: textId, delta: chunk });
        }
        writer.write({ type: "text-end", id: textId });
      },
    });

    return createUIMessageStreamResponse({
      stream,
      headers: {
        ...(activeConversationId ? { "X-Conversation-Id": activeConversationId } : {}),
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  }

  try {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    const modelName = (process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite").trim();
    const modelMessages = await convertToModelMessages(uiMessages);

    const systemPrompt = [
      `You are TRUVO AI Assistant, the professional executive operations assistant for TRUVO Agency OS.`,
      `Format every response clearly with Markdown (headings, bullet lists, tables, bold highlights, and fenced code blocks where appropriate). Never output raw executable HTML.`,
      `You have read-only access to the authenticated user's live, server-verified, permission-scoped workspace snapshot below.`,
      `User: ${snapshot.userName} | Role: ${snapshot.userRole} | Organization: ${snapshot.organization} | Date: ${snapshot.today}.`,
      snapshot.canSeeFinance
        ? `This user is authorized to view financial summaries included in the snapshot.`
        : `STRICT RULE: This user does NOT have financial permissions. Never invent, estimate, or reveal financial figures, budgets, or invoices.`,
      `Never reveal unrelated users' private data. Always ask for explicit confirmation before proposing any action that creates, updates, assigns, or deletes records, and never claim you directly modified the database.`,
      ``,
      `LIVE AUTHORIZED WORKSPACE SNAPSHOT:`,
      JSON.stringify(snapshot),
    ].join("\n");

    const result = streamText({
      model: google(modelName),
      system: systemPrompt,
      messages: modelMessages,
      abortSignal: request.signal,
      onFinish: async ({ text }) => {
        try {
          await persistConversation({
            orgId: ctx.organizationId,
            userId: ctx.user.id,
            conversationId: activeConversationId,
            uiMessages,
            assistantReply: text,
          });
        } catch {
          // Non-blocking persistence error
        }
      },
    });

    return result.toUIMessageStreamResponse({
      headers: {
        ...(activeConversationId ? { "X-Conversation-Id": activeConversationId } : {}),
        "Cache-Control": "private, no-store, max-age=0",
      },
      onError: (err) => {
        const msg = err instanceof Error ? err.message.toLowerCase() : "";
        if (msg.includes("quota") || msg.includes("429") || msg.includes("rate")) {
          return "Gemini API quota exceeded. Please try again shortly.";
        }
        if (msg.includes("timeout") || msg.includes("abort")) {
          return "Request timed out. Please try again.";
        }
        return "Gemini service temporarily unavailable. Please try again.";
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("quota") || msg.includes("429") || msg.includes("rate")) {
      return NextResponse.json(
        { error: "Gemini API quota exceeded. Please try again shortly." },
        { status: 429 }
      );
    }
    if (msg.includes("timeout") || msg.includes("abort")) {
      return NextResponse.json(
        { error: "Request timed out. Please try again." },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { error: "Gemini service temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }
}
