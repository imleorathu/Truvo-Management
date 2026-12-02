import { getWorkspaceContext } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { AiChat } from "@/components/ai-chat";

export default async function AiAssistantPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "ai.view");
  return (
    <div>
      <PageHeading
        title="AI Assistant"
        description="An optional assistant for operational questions, planning and writing support."
      />
      <AiChat />
      <p className="mt-3 text-xs text-muted">
        For privacy, this assistant only queries permission-scoped workspace records for your role and never mutates data without your confirmation.
      </p>
    </div>
  );
}
