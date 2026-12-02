import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { ClientsWorkspace } from "@/components/clients-workspace";
import { withReadRetry } from "@/utils/reliability";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "clients.view");
  const supabase = await createClient();

  const [clientsRes, membersRes] = await withReadRetry(
    async () =>
      Promise.all([
        readOrganizationRows(
          ctx,
          supabase
            .from("clients")
            .select(
              "id, name, company, email, phone, industry, status, contract_value, account_manager_id, created_at",
            )
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(250),
        ),
        readOrganizationRows(
          ctx,
          supabase
            .from("memberships")
            .select("user_id, role, profiles(full_name)")
            .eq("organization_id", ctx.organizationId),
        ),
      ]),
    { maxAttempts: 2 },
  );

  type MemberRow = {
    user_id: string;
    role: string;
    profiles: { full_name: string | null } | null;
  };
  const members = ((membersRes.data ?? []) as unknown as MemberRow[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team Member",
    }));

  return (
    <div>
      <PageHeading
        title="Clients CRM"
        description="Manage agency client accounts, contacts, retainers, communication history, and billing."
      />
      <ClientsWorkspace
        clients={
          (clientsRes.data ?? []) as {
            id: string;
            name: string;
            company: string | null;
            email: string | null;
            phone: string | null;
            industry: string | null;
            status: string;
            contract_value: number | null;
            account_manager_id: string | null;
            created_at: string;
          }[]
        }
        members={members}
        openNewDefault={sp.new === "1"}
      />
    </div>
  );
}
