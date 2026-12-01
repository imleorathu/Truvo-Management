import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { PageHeading } from "@/components/page-heading";
import { Card, FieldLabel, Input, ParticleButton, Select, StatusPill, SubmitButton, Textarea, cn } from "@/components/ui";
import {
  addClientCommunication,
  addClientContact,
  addClientService,
  updateClientRecord,
} from "@/lib/actions";
import { ArrowLeft } from "lucide-react";
import { format } from "date-fns";

const TABS = [
  ["overview", "Overview"],
  ["projects", "Projects"],
  ["services", "Services & Retainers"],
  ["documents", "Documents"],
  ["communication", "Communication"],
  ["invoices", "Invoices"],
  ["activity", "Activity"],
] as const;

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = sp.tab ?? "overview";
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();

  if (!client) notFound();

  const [contactsRes, projectsRes, servicesRes, docsRes, commsRes, invoicesRes, activityRes, membersRes] =
    await Promise.all([
      supabase.from("client_contacts").select("*").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("projects").select("id, title, status, priority, due_date, budget").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("client_services").select("*").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("project_files").select("*").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("client_communications").select("*").eq("client_id", id).order("occurred_at", { ascending: false }),
      supabase.from("invoices").select("*").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("activity_logs").select("*").eq("organization_id", ctx.organizationId).eq("entity_id", id).order("created_at", { ascending: false }).limit(25),
      supabase.from("memberships").select("user_id, role, profiles(full_name)").eq("organization_id", ctx.organizationId),
    ]);

  type MemberJoin = { user_id: string; role: string; profiles: { full_name: string | null } | null };
  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({ id: m.user_id, name: m.profiles?.full_name ?? "Team Member" }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-bold text-muted">
        <Link href="/clients" className="inline-flex items-center gap-1 hover:text-brand">
          <ArrowLeft size={14} /> Back to Clients
        </Link>
      </div>

      <PageHeading
        title={client.name}
        description={`${client.company ?? "Client account"} · ${client.industry ?? "Digital Agency Client"}`}
        action={<StatusPill value={client.status} />}
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={`/clients/${id}?tab=${key}`}
            className={cn(
              "rounded-xl px-3.5 py-2 text-xs font-bold transition",
              tab === key ? "bg-brand text-[#080808]" : "text-muted hover:bg-surface-muted hover:text-ink"
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
          <Card className="p-6">
            <h2 className="text-sm font-medium text-ink">Edit Client Details</h2>
            <form action={updateClientRecord.bind(null, id)} className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <FieldLabel>Client Name *</FieldLabel>
                <Input name="name" defaultValue={client.name} required />
              </div>
              <div>
                <FieldLabel>Company</FieldLabel>
                <Input name="company" defaultValue={client.company ?? ""} />
              </div>
              <div>
                <FieldLabel>Email</FieldLabel>
                <Input name="email" type="email" defaultValue={client.email ?? ""} />
              </div>
              <div>
                <FieldLabel>Phone</FieldLabel>
                <Input name="phone" defaultValue={client.phone ?? ""} />
              </div>
              <div>
                <FieldLabel>Industry</FieldLabel>
                <Input name="industry" defaultValue={client.industry ?? ""} />
              </div>
              <div>
                <FieldLabel>Status</FieldLabel>
                <Select name="status" defaultValue={client.status}>
                  {["lead", "active", "inactive", "completed", "archived"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Account Manager</FieldLabel>
                <Select name="account_manager_id" defaultValue={client.account_manager_id ?? ""}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Contract Value (LKR)</FieldLabel>
                <Input name="contract_value" type="number" step="0.01" defaultValue={client.contract_value ?? ""} />
              </div>
              <div className="md:col-span-2">
                <FieldLabel>Address</FieldLabel>
                <Input name="address" defaultValue={client.address ?? ""} />
              </div>
              <div>
                <FieldLabel>Contract Start</FieldLabel>
                <Input name="contract_start" type="date" defaultValue={client.contract_start ?? ""} />
              </div>
              <div>
                <FieldLabel>Contract End</FieldLabel>
                <Input name="contract_end" type="date" defaultValue={client.contract_end ?? ""} />
              </div>
              <div className="md:col-span-2">
                <FieldLabel>Account Notes</FieldLabel>
                <Textarea name="notes" rows={3} defaultValue={client.notes ?? ""} />
              </div>
              <div className="flex justify-end md:col-span-2">
                <ParticleButton type="submit" pendingLabel="Updating..." successLabel="Updated">Update Client</ParticleButton>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="text-sm font-medium text-ink">Contact Persons</h2>
            <div className="mt-4 space-y-2.5">
              {(contactsRes.data ?? []).length === 0 ? (
                <p className="text-xs text-muted">No secondary contacts added yet.</p>
              ) : (
                (contactsRes.data ?? []).map((ct) => (
                  <div key={ct.id} className="rounded-xl border border-line bg-surface-muted p-3 text-xs">
                    <div className="font-bold text-ink">{ct.name}</div>
                    <div className="text-muted">{ct.role ?? "Stakeholder"}</div>
                    <div className="mt-1 text-[11px] text-muted">
                      {ct.email ?? "—"} · {ct.phone ?? "—"}
                    </div>
                  </div>
                ))
              )}
            </div>
            <form action={addClientContact.bind(null, id)} className="mt-5 space-y-3 border-t border-line pt-4">
              <div className="text-xs font-bold text-ink">Add Contact Person</div>
              <Input name="name" required placeholder="Contact name" />
              <Input name="role" placeholder="Job title (e.g. Marketing Director)" />
              <Input name="email" type="email" placeholder="Email" />
              <Input name="phone" placeholder="Phone" />
              <SubmitButton size="sm" pendingText="Adding..." className="w-full">
                Add Contact
              </SubmitButton>
            </form>
          </Card>
        </div>
      )}

      {tab === "projects" && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div className="text-sm font-medium text-ink">Client Projects ({(projectsRes.data ?? []).length})</div>
            <Link href="/projects?new=1" className="rounded-xl bg-brand px-3 py-1.5 text-xs font-medium text-[#080808]">
              + New Project
            </Link>
          </div>
          <div className="divide-y divide-line">
            {(projectsRes.data ?? []).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted">No projects linked to this client yet.</div>
            ) : (
              (projectsRes.data ?? []).map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center justify-between px-5 py-4 hover:bg-surface-muted">
                  <div>
                    <div className="text-sm font-bold text-ink">{p.title}</div>
                    <div className="mt-0.5 text-xs text-muted">Due {p.due_date ?? "Not set"} · Budget {p.budget ? `LKR ${Number(p.budget).toLocaleString()}` : "—"}</div>
                  </div>
                  <StatusPill value={p.status} />
                </Link>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === "services" && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
              Purchased Services & Retainers ({(servicesRes.data ?? []).length})
            </div>
            <div className="divide-y divide-line">
              {(servicesRes.data ?? []).length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">No services or retainers recorded yet.</div>
              ) : (
                (servicesRes.data ?? []).map((s) => (
                  <div key={s.id} className="flex items-start justify-between gap-4 px-5 py-4">
                    <div>
                      <div className="text-sm font-bold text-ink">{s.name}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        {s.billing_type} · {s.currency} {Number(s.monthly_fee).toLocaleString()} / mo
                      </div>
                      {s.deliverables_summary && (
                        <p className="mt-1.5 text-xs text-muted">{s.deliverables_summary}</p>
                      )}
                    </div>
                    <StatusPill value={s.status} />
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-medium text-ink">Add Service / Retainer Package</h3>
            <form action={addClientService.bind(null, id)} className="mt-4 space-y-3">
              <Input name="name" required placeholder="e.g. Monthly Social Media Retainer" />
              <Select name="billing_type" defaultValue="retainer">
                <option value="retainer">Monthly Retainer</option>
                <option value="project">Fixed Project</option>
                <option value="hourly">Hourly</option>
                <option value="one_time">One-Time</option>
              </Select>
              <Input name="monthly_fee" type="number" step="0.01" required placeholder="Monthly fee (LKR)" />
              <div className="grid grid-cols-2 gap-2">
                <Input name="start_date" type="date" />
                <Input name="renewal_date" type="date" />
              </div>
              <Textarea name="deliverables_summary" rows={3} placeholder="Included deliverables (e.g. 12 posts, 4 reels, monthly report)" />
              <ParticleButton type="submit" className="w-full" pendingLabel="Saving..." successLabel="Saved">Save Package</ParticleButton>
            </form>
          </Card>
        </div>
      )}

      {tab === "documents" && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <span className="text-sm font-medium text-ink">Client Documents ({(docsRes.data ?? []).length})</span>
            <Link href="/files" className="text-xs font-bold text-brand hover:underline">Manage in File Manager</Link>
          </div>
          <div className="divide-y divide-line">
            {(docsRes.data ?? []).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted">No files tagged to this client yet.</div>
            ) : (
              (docsRes.data ?? []).map((f) => (
                <div key={f.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                  <span className="font-bold text-ink">{f.file_name}</span>
                  <span className="text-muted">{f.folder} · {format(new Date(f.created_at), "dd MMM yyyy")}</span>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === "communication" && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">Communication History</div>
            <div className="divide-y divide-line">
              {(commsRes.data ?? []).length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">No communication logs yet.</div>
              ) : (
                (commsRes.data ?? []).map((c) => (
                  <div key={c.id} className="px-5 py-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-ink">{c.subject}</span>
                      <StatusPill value={c.channel} />
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-muted">{c.summary}</p>
                    <div className="mt-1 text-[10px] text-muted">{format(new Date(c.occurred_at), "dd MMM yyyy, HH:mm")}</div>
                  </div>
                ))
              )}
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="text-sm font-medium text-ink">Log Client Communication</h3>
            <form action={addClientCommunication.bind(null, id)} className="mt-4 space-y-3">
              <Select name="channel" defaultValue="meeting">
                <option value="meeting">Meeting</option>
                <option value="email">Email</option>
                <option value="call">Phone Call</option>
                <option value="whatsapp">WhatsApp / Chat</option>
              </Select>
              <Input name="subject" required placeholder="Subject" />
              <Textarea name="summary" required rows={4} placeholder="Meeting notes, action items, decisions..." />
              <ParticleButton type="submit" className="w-full" pendingLabel="Saving..." successLabel="Saved">Save Log</ParticleButton>
            </form>
          </Card>
        </div>
      )}

      {tab === "invoices" && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <span className="text-sm font-medium text-ink">Client Invoices ({(invoicesRes.data ?? []).length})</span>
            <Link href="/invoices?new=1" className="rounded-xl bg-brand px-3 py-1.5 text-xs font-medium text-[#080808]">+ Create Invoice</Link>
          </div>
          <div className="divide-y divide-line">
            {(invoicesRes.data ?? []).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted">No invoices issued for this client yet.</div>
            ) : (
              (invoicesRes.data ?? []).map((inv) => (
                <div key={inv.id} className="flex items-center justify-between px-5 py-4 text-xs">
                  <div>
                    <div className="font-bold text-ink">{inv.invoice_number}</div>
                    <div className="text-muted">Due {inv.due_date ?? "—"}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-ink">{inv.currency} {Number(inv.amount).toLocaleString()}</span>
                    <StatusPill value={inv.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === "activity" && (
        <Card className="divide-y divide-line">
          {(activityRes.data ?? []).length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">No recorded activity for this client yet.</div>
          ) : (
            (activityRes.data ?? []).map((a) => (
              <div key={a.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                <span className="font-semibold text-ink">{a.summary ?? a.action}</span>
                <span className="text-muted">{format(new Date(a.created_at), "dd MMM yyyy, HH:mm")}</span>
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
}
