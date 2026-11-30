import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { PageHeading } from "@/components/page-heading";
import { Card, StatusPill } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { ArrowUpRight, FileText, Receipt, Repeat, Wallet } from "lucide-react";

export default async function FinancePage() {
  const ctx = await getWorkspaceContext();
  if (!["owner", "admin", "finance_manager"].includes(ctx.role)) {
    redirect("/dashboard");
  }
  const supabase = await createClient();

  const [invoicesRes, paymentsRes, expensesRes, retainersRes, projectsRes, timeRes] =
    await Promise.all([
      supabase.from("invoices").select("id, invoice_number, amount, currency, status, due_date, clients(name)").eq("organization_id", ctx.organizationId).order("created_at", { ascending: false }),
      supabase.from("payments").select("amount").eq("organization_id", ctx.organizationId),
      supabase.from("expenses").select("amount, category, project_id").eq("organization_id", ctx.organizationId),
      supabase.from("client_services").select("monthly_fee, additional_charges, status").eq("organization_id", ctx.organizationId).eq("billing_type", "retainer"),
      supabase.from("projects").select("id, title, budget, status").eq("organization_id", ctx.organizationId),
      supabase.from("time_entries").select("project_id, duration_minutes, profiles(hourly_rate)").eq("organization_id", ctx.organizationId),
    ]);

  const invoices = invoicesRes.data ?? [];
  const totalInvoiced = invoices.reduce((a, i) => a + Number(i.amount ?? 0), 0);
  const totalPaid =
    (paymentsRes.data ?? []).reduce((a, p) => a + Number(p.amount ?? 0), 0) ||
    invoices.filter((i) => i.status === "paid").reduce((a, i) => a + Number(i.amount ?? 0), 0);
  const totalExpenses = (expensesRes.data ?? []).reduce((a, e) => a + Number(e.amount ?? 0), 0);
  const labourCost = (timeRes.data ?? []).reduce((acc, t) => {
    const rate = Number((t.profiles as { hourly_rate?: number } | null)?.hourly_rate ?? 0);
    return acc + (Number(t.duration_minutes ?? 0) / 60) * rate;
  }, 0);
  const mrr = (retainersRes.data ?? [])
    .filter((r) => r.status === "active")
    .reduce((a, r) => a + Number(r.monthly_fee ?? 0) + Number(r.additional_charges ?? 0), 0);
  const netProfit = totalPaid - totalExpenses - labourCost;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Finance Overview"
        description="Agency revenue, outstanding receivables, retainers MRR, labour + operational costs, and project profitability."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/invoices?new=1" className="rounded-xl bg-brand px-3.5 py-2 text-xs font-medium text-[#080808]">+ New Invoice</Link>
            <Link href="/expenses" className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:border-brand">Log Expense</Link>
            <Link href="/retainers" className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:border-brand">Retainers</Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected Revenue" value={`LKR ${Math.round(totalPaid).toLocaleString()}`} detail={`LKR ${Math.round(totalInvoiced).toLocaleString()} total billed`} icon={Wallet} accent />
        <StatCard label="Active Retainer MRR" value={`LKR ${Math.round(mrr).toLocaleString()}`} detail="Recurring monthly packages" icon={Repeat} />
        <StatCard label="Total Costs" value={`LKR ${Math.round(totalExpenses + labourCost).toLocaleString()}`} detail={`Expenses + LKR ${Math.round(labourCost).toLocaleString()} labour`} icon={Receipt} />
        <StatCard label="Net Profitability" value={`LKR ${Math.round(netProfit).toLocaleString()}`} detail="Collected minus expenses & labour" icon={FileText} />
      </div>

      {/* Project Profitability Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-sm font-medium text-ink">Project Budgets & Cost Tracking</h2>
          <Link href="/reports" className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline">Full Reports <ArrowUpRight size={14} /></Link>
        </div>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead className="bg-surface-muted text-[12px] font-medium text-muted">
              <tr>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Budget</th>
                <th className="px-5 py-3">Expenses</th>
                <th className="px-5 py-3">Est. Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(projectsRes.data ?? []).length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-muted">No projects with financial data yet.</td></tr>
              ) : (
                (projectsRes.data ?? []).map((p) => {
                  const pExp = (expensesRes.data ?? []).filter((e) => e.project_id === p.id).reduce((a, b) => a + Number(b.amount ?? 0), 0);
                  const budget = Number(p.budget ?? 0);
                  return (
                    <tr key={p.id} className="hover:bg-surface-muted/60">
                      <td className="px-5 py-3.5 font-bold text-ink"><Link href={`/projects/${p.id}`} className="hover:text-brand">{p.title}</Link></td>
                      <td className="px-5 py-3.5"><StatusPill value={p.status} /></td>
                      <td className="px-5 py-3.5 text-ink">LKR {budget.toLocaleString()}</td>
                      <td className="px-5 py-3.5 text-muted">LKR {pExp.toLocaleString()}</td>
                      <td className="px-5 py-3.5 font-medium text-brand">LKR {(budget - pExp).toLocaleString()}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
