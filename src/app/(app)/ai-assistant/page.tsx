import type { Metadata } from "next";
import { createClient } from "@/services/supabase/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { getRoleSuggestedPrompts } from "@/modules/ai/services/assistant-context.server";
import { AssistantWorkspaceLoader } from "@/modules/ai/components/AssistantWorkspaceLoader";
import type { ConversationSummary } from "@/modules/ai/components/AssistantWorkspace";

export const metadata: Metadata = {
  title: "EDITH · TRUVO Workspace",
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

  return (
    <div className="space-y-4">
      <PageHeading
        title="EDITH"
        description="Your intelligent TRUVO assistant."
      />
      <AssistantWorkspaceLoader
        initialConversations={(conversations ?? []) as ConversationSummary[]}
        suggestedPrompts={suggestedPrompts}
        userRole={ctx.role}
      />
    </div>
  );
}
