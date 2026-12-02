import { readOrganizationRows } from "@/services/supabase/organization-read";
import Link from "next/link";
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
  Textarea,
} from "@/components/ui";
import { addClientService, updateRetainerStatus } from "@/lib/actions";

export default async function RetainersPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "retainers.view");
  const supabase = await createClient();

  const [retainersRes, clientsRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("client_services")
        .select("*, clients(name)")
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false }),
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

  const retainers = retainersRes.data ?? [];
  const activeMrr = retainers
    .filter((r) => r.status === "active")
    .reduce(
      (acc, r) =>
        acc + Number(r.monthly_fee ?? 0) + Number(r.additional_charges ?? 0),
      0,
    );

  async function createRetainerAction(formData: FormData) {
    "use server";
    const clientId = String(formData.get("client_id") ?? "");
    if (!clientId) throw new Error("Select a client.");
    await addClientService(clientId, formData);
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Retainers & Service Packages"
        description="Manage recurring monthly client packages, included deliverables, renewal dates, and additional charges."
        action={
          <div className="rounded-xl border border-brand/40 bg-[#080808] px-4 py-2 text-xs font-medium text-[#F4F4F2]">
            Active MRR:{" "}
            <span className="text-brand">LKR {activeMrr.toLocaleString()}</span>
          </div>
        }
      />

      <Card className="p-6">
        <h2 className="text-sm font-medium text-ink">
          Create Retainer Package
        </h2>
        {(clientsRes.data ?? []).length === 0 ? (
          <p className="mt-2 text-xs text-muted">
            Add a client in{" "}
            <Link href="/clients" className="font-bold text-brand underline">
              Clients CRM
            </Link>{" "}
            first.
          </p>
        ) : (
          <form
            action={createRetainerAction}
            className="mt-4 grid gap-4 md:grid-cols-3"
          >
            <input type="hidden" name="billing_type" value="retainer" />
            <div>
              <FieldLabel>Client *</FieldLabel>
              <Select
                name="client_id"
                required
                defaultValue={clientsRes.data?.[0]?.id ?? ""}
              >
                {(clientsRes.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Package Name *</FieldLabel>
              <Input
                name="name"
                required
                placeholder="Growth Social + Paid Media Retainer"
              />
            </div>
            <div>
              <FieldLabel>Monthly Fee (LKR) *</FieldLabel>
              <Input
                name="monthly_fee"
                type="number"
                step="0.01"
                required
                placeholder="180000"
              />
            </div>
            <div>
              <FieldLabel>Start Date</FieldLabel>
              <Input name="start_date" type="date" />
            </div>
            <div>
              <FieldLabel>Renewal Date</FieldLabel>
              <Input name="renewal_date" type="date" />
            </div>
            <div>
              <FieldLabel>Additional Charges (LKR)</FieldLabel>
              <Input
                name="additional_charges"
                type="number"
                step="0.01"
                defaultValue="0"
              />
            </div>
            <div className="md:col-span-3">
              <FieldLabel>Included Deliverables</FieldLabel>
              <Textarea
                name="deliverables_summary"
                rows={2}
                placeholder="16 static designs, 6 reels, ad campaign management, monthly analytics report"
              />
            </div>
            <div className="flex justify-end md:col-span-3">
              <ParticleButton
                type="submit"
                pendingLabel="Saving..."
                successLabel="Saved"
              >
                Save Retainer
              </ParticleButton>
            </div>
          </form>
        )}
      </Card>

      {retainers.length === 0 ? (
        <EmptyState
          title="No retainers configured"
          description="Create recurring client service packages to forecast monthly agency revenue."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {retainers.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[12px] font-medium text-brand">
                    {(r.clients as { name?: string } | null)?.name ?? "Client"}
                  </div>
                  <h3 className="mt-0.5 text-base font-medium text-ink">
                    {r.name}
                  </h3>
                </div>
                <StatusPill value={r.status} />
              </div>
              <div className="mt-3 text-xl font-medium text-ink">
                {r.currency} {Number(r.monthly_fee).toLocaleString()}{" "}
                <span className="text-xs font-semibold text-muted">
                  / month
                </span>
              </div>
              {r.deliverables_summary && (
                <p className="mt-2 text-xs leading-5 text-muted">
                  {r.deliverables_summary}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-muted">
                <span>
                  Renewal:{" "}
                  <b className="text-ink">{r.renewal_date ?? "Monthly auto"}</b>
                </span>
                <div className="flex gap-1.5">
                  {["active", "paused", "pending_renewal", "completed"].map(
                    (s) => (
                      <form
                        key={s}
                        action={updateRetainerStatus.bind(null, r.id, s)}
                      >
                        <SubmitButton
                          variant="outline"
                          size="sm"
                          pendingText="..."
                          className="h-7 px-2 text-[10px] font-bold capitalize text-muted hover:border-brand hover:text-ink"
                        >
                          {s.replaceAll("_", " ")}
                        </SubmitButton>
                      </form>
                    ),
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
