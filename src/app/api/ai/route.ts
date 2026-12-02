import { NextResponse } from "next/server";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";
import { hasPermission } from "@/lib/rbac/permissions";

type ChatMessage = { role: "user" | "assistant"; content: string };

export async function POST(request: Request) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (ctx.role === "client") {
    return NextResponse.json(
      { error: "Assistant is restricted to internal agency members." },
      { status: 403 }
    );
  }
  const denied = enforceApiPermission(ctx, "ai.view");
  if (denied) return denied;

  const supabase = await createClient();
  const orgId = ctx.organizationId;
  const user = { id: ctx.user.id };
  const membership = {
    organization_id: ctx.organizationId,
    role: ctx.role,
    organizations: { name: ctx.organizationName },
  };
  const body = (await request.json().catch(() => ({}))) as {
    messages?: ChatMessage[];
    conversationId?: string;
  };
  const messages: ChatMessage[] = Array.isArray(body.messages)
    ? body.messages.slice(-12).map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content ?? "").slice(0, 5000),
      }))
    : [];

  if (messages.length === 0) {
    return NextResponse.json({ error: "Provide at least one message." }, { status: 400 });
  }

  const today = new Date().toISOString().slice(0, 10);
  const canSeeFinance = hasPermission(ctx.permissions, "finance.view");
  const canSeeClients = hasPermission(ctx.permissions, "clients.view");
  const canSeeApprovals = hasPermission(ctx.permissions, "approvals.view");

  const [projectsRes, tasksRes, clientsRes, approvalsRes, invoicesRes] = await Promise.all([
    canSeeFinance
      ? supabase
          .from("projects")
          .select("title, status, priority, due_date, budget")
          .eq("organization_id", orgId)
          .limit(20)
      : supabase
          .from("projects")
          .select("title, status, priority, due_date")
          .eq("organization_id", orgId)
          .limit(20),
    supabase.from("tasks").select("title, status, priority, due_date").eq("organization_id", orgId).limit(30),
    canSeeClients
      ? supabase.from("clients").select("name, status, industry").eq("organization_id", orgId).limit(20)
      : Promise.resolve({ data: [] }),
    canSeeApprovals
      ? supabase.from("creative_approvals").select("title, status").eq("organization_id", orgId).limit(15)
      : Promise.resolve({ data: [] }),
    canSeeFinance
      ? supabase.from("invoices").select("invoice_number, amount, status, due_date").eq("organization_id", orgId).limit(15)
      : Promise.resolve({ data: [] }),
  ]);

  const projects = (projectsRes.data ?? []) as {
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
    budget?: number | null;
  }[];
  const tasks = tasksRes.data ?? [];
  const clients = clientsRes.data ?? [];
  const approvals = approvalsRes.data ?? [];
  const invoices = invoicesRes.data ?? [];
  const overdueTasks = tasks.filter((t) => t.due_date && t.due_date < today && t.status !== "completed");
  const pendingApprovals = approvals.filter((a) => ["pending_internal", "pending_client", "revision_requested"].includes(a.status));

  const workspaceSnapshot = {
    organization: (membership.organizations as { name?: string } | null)?.name ?? "TRUVO",
    userRole: membership.role,
    today,
    summary: {
      totalProjects: projects.length,
      totalClients: clients.length,
      totalTasks: tasks.length,
      overdueTasksCount: overdueTasks.length,
      pendingApprovalsCount: pendingApprovals.length,
      ...(canSeeFinance ? { invoicesCount: invoices.length } : {}),
    },
    projects,
    overdueTasks,
    pendingApprovals,
    clients,
  };

  const apiKey = process.env.OPENAI_API_KEY;
  let reply = "";

  if (!apiKey) {
    reply = [
      `**Live TRUVO Workspace Snapshot (${workspaceSnapshot.organization})**`,
      `- **Projects:** ${projects.length} total (${projects.filter((p) => p.status === "active" || p.status === "in_progress").length} active)`,
      `- **Clients:** ${clients.length} total (${clients.filter((c) => c.status === "active").length} active)`,
      `- **Tasks:** ${tasks.length} total · **${overdueTasks.length} overdue**`,
      `- **Pending Creative Approvals:** ${pendingApprovals.length}`,
      overdueTasks.length > 0
        ? `\n**Overdue Tasks Requiring Attention:**\n${overdueTasks.slice(0, 5).map((t) => `• ${t.title} (due ${t.due_date}, ${t.priority})`).join("\n")}`
        : "\nNo overdue tasks detected.",
      `\n_Tip: Add \`OPENAI_API_KEY\` to your server environment to enable full generative AI drafting, risk analysis, and weekly reports._`,
    ].join("\n");
  } else {
    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
          instructions: `You are TRUVO AI, the executive operations assistant for TRUVO Agency OS. Be concise, structured, and practical. You have read-only access to the logged-in user's live permission-scoped Supabase snapshot below. Always ask for explicit user confirmation before proposing to create, assign, approve, or delete records, and never claim you mutated the database directly.\n\nLIVE WORKSPACE DATA:\n${JSON.stringify(workspaceSnapshot)}`,
          input: messages,
        }),
      });
    } catch {
      return NextResponse.json(
        { error: "AI provider request timed out or could not be reached." },
        { status: 504 }
      );
    }

    const data = (await response.json().catch(() => null)) as {
      error?: { message?: string };
      output?: { content?: { type?: string; text?: string }[] }[];
    } | null;

    if (!response.ok || !data) {
      return NextResponse.json(
        { error: data?.error?.message ?? "AI provider request failed." },
        { status: response.ok ? 502 : response.status }
      );
    }
    reply =
      data.output
        ?.flatMap((item) => item.content ?? [])
        .filter((c) => c.type === "output_text")
        .map((c) => c.text ?? "")
        .join("\n") || "No text response was returned.";
  }

  const updatedMessages = [...messages, { role: "assistant" as const, content: reply }];
  const title = messages.find((m) => m.role === "user")?.content.slice(0, 60) ?? "Workspace Query";

  let conversationId = typeof body.conversationId === "string" ? body.conversationId : undefined;
  if (conversationId) {
    await supabase
      .from("ai_conversations")
      .update({ messages: updatedMessages, title })
      .eq("id", conversationId)
      .eq("organization_id", orgId)
      .eq("user_id", user.id);
  } else {
    const { data: created } = await supabase
      .from("ai_conversations")
      .insert({
        organization_id: orgId,
        user_id: user.id,
        title,
        messages: updatedMessages,
      })
      .select("id")
      .single();
    conversationId = created?.id;
  }

  return NextResponse.json({ reply, conversationId });
}
