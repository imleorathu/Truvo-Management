import { readOrganizationRows } from "@/services/supabase/organization-read";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { hasPermission } from "@/lib/rbac/permissions";
import { withReadRetry } from "@/utils/reliability";
import {
  ClientDetailsView,
  type ClientContactRow,
  type ClientDetailRecord,
  type ClientTabKey,
} from "@/modules/clients/components/ClientDetailsView";

const VALID_TABS = new Set<ClientTabKey>([
  "overview",
  "projects",
  "services",
  "documents",
  "communication",
  "invoices",
  "activity",
]);

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const initialTab: ClientTabKey =
    sp.tab && VALID_TABS.has(sp.tab as ClientTabKey)
      ? (sp.tab as ClientTabKey)
      : "overview";

  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "clients.view");
  const supabase = await createClient();

  // Only load essential Overview data upfront (3 parallel queries instead of 9).
  // Secondary tabs (Projects, Services, Documents, Communication, Invoices, Activity)
  // load independently on demand via /api/v1/clients/[id]?tab=... and cache client-side.
  const [clientRes, contactsRes, membersRes] = await withReadRetry(
    async () =>
      Promise.all([
        supabase
          .from("clients")
          .select(
            "id, name, company, email, phone, industry, address, status, account_manager_id, contract_value, contract_start, contract_end, notes",
          )
          .eq("id", id)
          .eq("organization_id", ctx.organizationId)
          .maybeSingle(),
        readOrganizationRows(
          ctx,
          supabase
            .from("client_contacts")
            .select("id, name, role, email, phone")
            .eq("client_id", id)
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(100),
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

  if (!clientRes.data) notFound();

  type MemberJoin = {
    user_id: string;
    role: string;
    profiles: { full_name: string | null } | null;
  };
  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team Member",
    }));

  const canViewFinance =
    hasPermission(ctx.permissions, "finance.view") ||
    hasPermission(ctx.permissions, "invoices.view");

  const sanitizedClient: ClientDetailRecord = {
    ...(clientRes.data as ClientDetailRecord),
    contract_value: canViewFinance
      ? (clientRes.data as ClientDetailRecord).contract_value
      : null,
  };

  return (
    <ClientDetailsView
      client={sanitizedClient}
      initialContacts={(contactsRes.data ?? []) as ClientContactRow[]}
      members={members}
      initialTab={
        initialTab === "invoices" && !canViewFinance ? "overview" : initialTab
      }
      canViewInvoices={canViewFinance}
    />
  );
}
