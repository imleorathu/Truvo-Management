import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import {
  Card,
  EmptyState,
  FieldLabel,
  Input,
  ParticleButton,
  Select,
  StatusPill,
  SubmitButton,
} from "@/components/ui";
import { createExpense, deleteExpense } from "@/lib/actions";
import { Trash2 } from "lucide-react";

export default async function ExpensesPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "expenses.view");
  const supabase = await createClient();

  const [expensesRes, projectsRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("expenses")
        .select("*, projects(title)")
        .eq("organization_id", ctx.organizationId)
        .order("incurred_on", { ascending: false }),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("projects")
        .select("id, title")
        .eq("organization_id", ctx.organizationId)
        .order("title"),
    ),
  ]);

  const expenses = expensesRes.data ?? [];
  const total = expenses.reduce((acc, e) => acc + Number(e.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Expenses"
        description="Track software subscriptions, freelance contractors, media production, ad spend, and agency operating costs."
        action={
          <div className="rounded-xl border border-line bg-surface px-4 py-2 text-xs font-medium text-ink">
            Total:{" "}
            <span className="text-brand">LKR {total.toLocaleString()}</span>
          </div>
        }
      />

      <Card className="p-6">
        <h2 className="text-sm font-medium text-ink">Record Expense</h2>
        <form action={createExpense} className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <FieldLabel>Category *</FieldLabel>
            <Select name="category" defaultValue="software">
              {[
                "software",
                "contractor",
                "production",
                "advertising",
                "equipment",
                "travel",
                "office",
                "other",
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Vendor</FieldLabel>
            <Input name="vendor" placeholder="Adobe, Meta, Freelancer..." />
          </div>
          <div>
            <FieldLabel>Project (optional)</FieldLabel>
            <Select name="project_id" defaultValue="">
              <option value="">General overhead</option>
              {(projectsRes.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Description *</FieldLabel>
            <Input
              name="description"
              required
              placeholder="Creative Cloud seats / shoot lighting"
            />
          </div>
          <div>
            <FieldLabel>Amount (LKR) *</FieldLabel>
            <Input
              name="amount"
              type="number"
              step="0.01"
              required
              placeholder="25000"
            />
          </div>
          <div>
            <FieldLabel>Date *</FieldLabel>
            <Input
              name="incurred_on"
              type="date"
              required
              defaultValue={new Date().toISOString().slice(0, 10)}
            />
          </div>
          <div className="flex justify-end md:col-span-3">
            <ParticleButton
              type="submit"
              pendingLabel="Saving..."
              successLabel="Saved"
            >
              Save Expense
            </ParticleButton>
          </div>
        </form>
      </Card>

      {expenses.length === 0 ? (
        <EmptyState
          title="No expenses logged"
          description="Record operating and project expenses to calculate real agency profitability."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-surface-muted text-[12px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Project</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {expenses.map((e) => (
                  <tr key={e.id} className="hover:bg-surface-muted/60">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-ink">{e.description}</div>
                      {e.vendor && (
                        <div className="text-[11px] text-muted">{e.vendor}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill value={e.category} />
                    </td>
                    <td className="px-5 py-3.5 text-muted">
                      {(e.projects as { title?: string } | null)?.title ??
                        "Overhead"}
                    </td>
                    <td className="px-5 py-3.5 text-muted">{e.incurred_on}</td>
                    <td className="px-5 py-3.5 font-medium text-ink">
                      {e.currency} {Number(e.amount).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <form action={deleteExpense.bind(null, e.id)}>
                        <SubmitButton
                          variant="ghost"
                          size="icon"
                          pendingText=""
                          aria-label={`Delete expense ${e.description}`}
                          title="Delete expense"
                          className="h-8 w-8 text-muted hover:text-brand"
                        >
                          <Trash2 size={13} />
                        </SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
