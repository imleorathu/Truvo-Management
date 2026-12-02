import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { InvoicesClient } from "@/components/invoices-client";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "invoices.view");
  const supabase = await createClient();

  const [invoicesRes, paymentsRes, clientsRes, projectsRes] = await Promise.all(
    [
      readOrganizationRows(
        ctx,
        supabase
          .from("invoices")
          .select("*, clients(name)")
          .eq("organization_id", ctx.organizationId)
          .order("created_at", { ascending: false }),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("payments")
          .select("invoice_id, amount")
          .eq("organization_id", ctx.organizationId),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("clients")
          .select("id, name")
          .eq("organization_id", ctx.organizationId)
          .order("name"),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("projects")
          .select("id, title")
          .eq("organization_id", ctx.organizationId)
          .order("title"),
      ),
    ],
  );

  const paidByInv = new Map<string, number>();
  for (const p of paymentsRes.data ?? []) {
    paidByInv.set(
      p.invoice_id,
      (paidByInv.get(p.invoice_id) ?? 0) + Number(p.amount ?? 0),
    );
  }

  const invoices = (invoicesRes.data ?? []).map((inv) => ({
    id: inv.id,
    invoice_number: inv.invoice_number,
    amount: Number(inv.amount ?? 0),
    currency: inv.currency,
    tax_rate: Number(inv.tax_rate ?? 0),
    discount_amount: Number(inv.discount_amount ?? 0),
    status: inv.status,
    issued_at: inv.issued_at,
    due_date: inv.due_date,
    notes: inv.notes,
    client_name: (inv.clients as { name?: string } | null)?.name ?? null,
    paid_total: paidByInv.get(inv.id) ?? 0,
  }));

  return (
    <div>
      <PageHeading
        title="Invoices & Billing"
        description="Generate client invoices with tax & discounts, record payments, and export branded PDF invoices."
      />
      <InvoicesClient
        invoices={invoices}
        clients={(clientsRes.data ?? []) as { id: string; name: string }[]}
        projects={(projectsRes.data ?? []) as { id: string; title: string }[]}
        organizationName={ctx.organizationName}
        openNewDefault={sp.new === "1"}
      />
    </div>
  );
}
