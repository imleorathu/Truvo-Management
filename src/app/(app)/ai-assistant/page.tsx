import type { Metadata } from "next";
import { createClient } from "@/services/supabase/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { getRoleSuggestedPrompts } from "@/modules/ai/services/assistant-context.server";
import { AssistantWorkspaceLoader } from "@/modules/ai/components/AssistantWorkspaceLoader";
import type { ConversationSummary } from "@/modules/ai/components/AssistantWorkspace";

export const metadata: Metadata = {
  title: "AI Assistant · TRUVO Workspace",
};

export default async function AiAssistantPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "ai.view");

  const supabase = await createClient();
  const { data: conversations } = await supabase
    .from("ai_conversations")
    .select("id, title, created_at, updated_at")
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  const suggestedPrompts = getRoleSuggestedPrompts(ctx.role, ctx.permissions);
  const geminiConfigured = Boolean(
    (process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? process.env.GEMINI_API_KEY ?? "").trim()
  );
  const modelLabel = (process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite").trim();

  return (
    <div className="space-y-4">
      <PageHeading
        title="AI Assistant"
        description="TRUVO operational intelligence powered by Google Gemini and assistant-ui."
      />
      <AssistantWorkspaceLoader
        initialConversations={(conversations ?? []) as ConversationSummary[]}
        suggestedPrompts={suggestedPrompts}
        userName={ctx.user.fullName || ctx.user.email || ""}
        userRole={ctx.role}
        geminiConfigured={geminiConfigured}
        modelLabel={modelLabel}
      />
    </div>
  );
}
