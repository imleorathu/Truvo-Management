import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { ApprovalsWorkspace } from "@/components/approvals-workspace";

export default async function ApprovalsPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "approvals.view");
  const supabase = await createClient();

  const [approvalsRes, revisionsRes, projectsRes, clientsRes] =
    await Promise.all([
      readOrganizationRows(
        ctx,
        supabase
          .from("creative_approvals")
          .select("*, projects(title), clients(name)")
          .eq("organization_id", ctx.organizationId)
          .order("created_at", { ascending: false }),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("approval_revisions")
          .select("id, approval_id, version, decision, notes, created_at")
          .eq("organization_id", ctx.organizationId)
          .order("created_at", { ascending: false }),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("projects")
          .select("id, title")
          .eq("organization_id", ctx.organizationId)
          .order("title"),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("clients")
          .select("id, name")
          .eq("organization_id", ctx.organizationId)
          .order("name"),
      ),
    ]);

  type ApprovalJoin = {
    id: string;
    title: string;
    content_type: string | null;
    asset_url: string | null;
    status: string;
    feedback: string | null;
    version: number;
    reviewed_at: string | null;
    approved_at: string | null;
    created_at: string;
    projects: { title: string | null } | null;
    clients: { name: string | null } | null;
  };

  const approvals = (
    (approvalsRes.data ?? []) as unknown as ApprovalJoin[]
  ).map((a) => ({
    ...a,
    project_title: a.projects?.title ?? null,
    client_name: a.clients?.name ?? null,
  }));

  return (
    <div>
      <PageHeading
        title="Creative Approvals"
        description="Structured Designer → Internal Review → Client Review → Approved / Revision → Final Delivery workflow."
      />
      <ApprovalsWorkspace
        approvals={approvals}
        revisions={(revisionsRes.data ?? []) as never[]}
        projects={(projectsRes.data ?? []) as { id: string; title: string }[]}
        clients={(clientsRes.data ?? []) as { id: string; name: string }[]}
      />
    </div>
  );
}
