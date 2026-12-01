import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { PageHeading } from "@/components/page-heading";
import { Card, EmptyState, FieldLabel, Input, Select, StatusPill, SubmitButton, Textarea } from "@/components/ui";
import { decideApproval, submitClientRequest } from "@/lib/actions";
import { sanitizeHttpUrl } from "@/utils/url";
import { CheckCircle2, RotateCcw } from "lucide-react";

export default async function PortalPage() {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: links } = await supabase
    .from("client_users")
    .select("client_id, clients(id, name, company)")
    .eq("user_id", ctx.user.id);

  type LinkJoin = { client_id: string; clients: { id: string; name: string; company: string | null } | null };
  const clientLinks = (links ?? []) as unknown as LinkJoin[];
  const ids = clientLinks.map((x) => x.client_id);

  const [projectsRes, approvalsRes, invoicesRes, requestsRes, filesRes] = ids.length
    ? await Promise.all([
        supabase.from("projects").select("id, title, status, priority, due_date").in("client_id", ids).order("created_at", { ascending: false }),
        supabase.from("creative_approvals").select("id, title, asset_url, status, feedback, version").in("client_id", ids).order("created_at", { ascending: false }),
        supabase.from("invoices").select("id, invoice_number, amount, currency, status, due_date").in("client_id", ids).order("created_at", { ascending: false }),
        supabase.from("client_requests").select("id, title, description, priority, status, created_at").in("client_id", ids).order("created_at", { ascending: false }),
        supabase.from("project_files").select("id, file_name, folder, created_at").in("client_id", ids).order("created_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const primaryClientId = ids[0];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Client Portal"
        description="Dedicated client-isolated portal for projects, creative approvals, project requests, files, and invoices."
      />

      {ids.length === 0 ? (
        <EmptyState
          title="No client account linked to this login"
          description="This portal displays strictly isolated data for users linked via client_users. Invite a client user from Team Members and select their Client organization to grant scoped portal access."
        />
      ) : (
        <>
          {/* Active Projects */}
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
              Your Projects ({(projectsRes.data ?? []).length})
            </div>
            <div className="divide-y divide-line">
              {(projectsRes.data ?? []).length === 0 ? (
                <div className="p-6 text-xs text-muted">No active projects yet.</div>
              ) : (
                (projectsRes.data ?? []).map((p) => (
                  <div key={p.id} className="flex items-center justify-between px-5 py-4 text-xs">
                    <div>
                      <div className="text-sm font-bold text-ink">{p.title}</div>
                      <div className="text-muted">Target Date: {p.due_date ?? "TBD"}</div>
                    </div>
                    <StatusPill value={p.status} />
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Creative Approvals */}
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
              Creative Deliverables for Your Review ({(approvalsRes.data ?? []).length})
            </div>
            <div className="divide-y divide-line">
              {(approvalsRes.data ?? []).length === 0 ? (
                <div className="p-6 text-xs text-muted">No deliverables awaiting your review.</div>
              ) : (
                (approvalsRes.data ?? []).map((a) => (
                  <div key={a.id} className="space-y-3 px-5 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-ink">{a.title} (v{a.version})</div>
                        {sanitizeHttpUrl(a.asset_url) && (
                          <a href={sanitizeHttpUrl(a.asset_url)!} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-brand underline">
                            View Deliverable Preview
                          </a>
                        )}
                      </div>
                      <StatusPill value={a.status} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <form action={decideApproval.bind(null, a.id, "approved", "Approved by client in portal")}>
                        <SubmitButton size="sm" pendingText="Approving..."><CheckCircle2 size={13} /> Approve Design</SubmitButton>
                      </form>
                      <form action={decideApproval.bind(null, a.id, "revision_requested", "Revision requested by client in portal")}>
                        <SubmitButton size="sm" variant="danger" pendingText="Sending..."><RotateCcw size={13} /> Request Revision</SubmitButton>
                      </form>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Invoices & Submit Request */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
                Invoices & Billing ({(invoicesRes.data ?? []).length})
              </div>
              <div className="divide-y divide-line">
                {(invoicesRes.data ?? []).length === 0 ? (
                  <div className="p-6 text-xs text-muted">No invoices available.</div>
                ) : (
                  (invoicesRes.data ?? []).map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                      <div>
                        <div className="font-bold text-ink">{inv.invoice_number}</div>
                        <div className="text-muted">Due {inv.due_date ?? "—"}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink">{inv.currency} {Number(inv.amount).toLocaleString()}</span>
                        <StatusPill value={inv.status} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-medium text-ink">Submit New Project Request</h3>
              <form action={submitClientRequest.bind(null, primaryClientId)} className="mt-4 space-y-3">
                <div><FieldLabel>Request Title *</FieldLabel><Input name="title" required placeholder="e.g. New product launch campaign" /></div>
                <div>
                  <FieldLabel>Priority</FieldLabel>
                  <Select name="priority" defaultValue="medium">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </Select>
                </div>
                <div><FieldLabel>Brief / Details *</FieldLabel><Textarea name="description" required rows={3} placeholder="Objectives, target dates, references..." /></div>
                <SubmitButton pendingText="Submitting..." className="w-full">Submit Request</SubmitButton>
              </form>
              {(requestsRes.data ?? []).length > 0 && (
                <div className="mt-5 divide-y divide-line border-t border-line pt-3">
                  {(requestsRes.data ?? []).map((r) => (
                    <div key={r.id} className="flex items-center justify-between py-2.5 text-xs">
                      <span className="font-bold text-ink">{r.title}</span>
                      <StatusPill value={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {(filesRes.data ?? []).length > 0 && (
            <Card className="divide-y divide-line">
              <div className="px-5 py-4 text-sm font-medium text-ink">Shared Files</div>
              {(filesRes.data ?? []).map((f) => (
                <div key={f.id} className="flex items-center justify-between px-5 py-3 text-xs">
                  <span className="font-bold text-ink">{f.file_name}</span>
                  <span className="capitalize text-muted">{f.folder}</span>
                </div>
              ))}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
