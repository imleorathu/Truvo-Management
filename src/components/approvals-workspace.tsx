"use client";

import { useState } from "react";
import { createApproval, decideApproval } from "@/lib/actions";
import { sanitizeHttpUrl } from "@/utils/url";
import { Button, Card, EmptyState, FieldLabel, Input, Select, StatusPill, SubmitButton, Textarea } from "@/components/ui";
import { CheckCircle2, FileText, RotateCcw, Send, Plus } from "lucide-react";
import { formatShortDateTimeInTz } from "@/utils";
import { toast } from "sonner";

type ApprovalRow = {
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
  project_title: string | null;
  client_name: string | null;
};

type RevisionRow = {
  id: string;
  approval_id: string;
  version: number;
  decision: string;
  notes: string | null;
  created_at: string;
};

function AssetPreview({ url, title }: { url?: string | null; title: string }) {
  const safeUrl = sanitizeHttpUrl(url);
  if (!safeUrl) return null;
  if (/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(safeUrl)) {
    return (
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={safeUrl} alt={title} className="max-h-56 w-full object-contain" />
      </div>
    );
  }
  if (/\.(mp4|webm|mov)(\?.*)?$/i.test(safeUrl)) {
    return (
      <video controls src={safeUrl} className="mt-3 max-h-56 w-full rounded-xl border border-line bg-[#080808]" />
    );
  }
  if (/\.pdf(\?.*)?$/i.test(safeUrl)) {
    return (
      <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line bg-surface-muted px-3 py-2 text-xs font-bold text-ink hover:border-brand">
        <FileText size={14} className="text-brand" /> Open PDF Deliverable
      </a>
    );
  }
  return (
    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-bold text-brand underline">
      Open Deliverable Link
    </a>
  );
}

export function ApprovalsWorkspace({
  approvals,
  revisions,
  projects,
  clients,
}: {
  approvals: ApprovalRow[];
  revisions: RevisionRow[];
  projects: { id: string; title: string }[];
  clients: { id: string; name: string }[];
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleCreate(formData: FormData) {
    try {
      await createApproval(formData);
      toast.success("Submitted deliverable for internal review.");
      setShowCreate(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Submission failed.");
    }
  }

  async function handleDecision(
    id: string,
    decision: "pending_client" | "approved" | "revision_requested" | "final_delivered"
  ) {
    setBusyId(id);
    try {
      await decideApproval(id, decision, notesById[id] ?? "");
      setNotesById((prev) => ({ ...prev, [id]: "" }));
      toast.success(`Updated status to ${decision.replaceAll("_", " ")}.`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Workflow Legend + Action */}
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-muted">
          <span className="rounded-lg bg-surface-muted px-2.5 py-1 text-ink">1. Designer Submission</span>
          <span>→</span>
          <span className="rounded-lg bg-surface-muted px-2.5 py-1 text-ink">2. Internal Review</span>
          <span>→</span>
          <span className="rounded-lg bg-brand/12 px-2.5 py-1 text-brand">3. Client Review</span>
          <span>→</span>
          <span className="rounded-lg bg-[#080808] px-2.5 py-1 text-[#F4F4F2] dark:bg-[#F4F4F2] dark:text-[#080808]">4. Approved / Final Delivery</span>
        </div>
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus size={14} /> Submit Deliverable
        </Button>
      </div>

      {showCreate && (
        <Card className="p-6">
          <h3 className="text-sm font-medium text-ink">Submit Creative Deliverable</h3>
          <form action={handleCreate} className="mt-4 grid gap-4 md:grid-cols-2">
            <div><FieldLabel>Deliverable Title *</FieldLabel><Input name="title" required placeholder="e.g. Brand Guideline Deck v1" /></div>
            <div>
              <FieldLabel>Content Format</FieldLabel>
              <Select name="content_type" defaultValue="image">
                <option value="image">Image / Design</option>
                <option value="video">Video / Reel</option>
                <option value="pdf">PDF / Deck</option>
                <option value="copy">Copy / Script</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Project</FieldLabel>
              <Select name="project_id" defaultValue="">
                <option value="">None</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel>Client</FieldLabel>
              <Select name="client_id" defaultValue="">
                <option value="">None</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="md:col-span-2">
              <FieldLabel>Asset Preview URL (Image, MP4 Video, or PDF)</FieldLabel>
              <Input name="asset_url" type="url" placeholder="https://..." />
            </div>
            <div className="md:col-span-2">
              <FieldLabel>Submission Notes</FieldLabel>
              <Textarea name="feedback" rows={2} placeholder="Context for internal reviewer or client..." />
            </div>
            <div className="flex justify-end gap-2 md:col-span-2">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <SubmitButton pendingText="Submitting...">Submit for Review</SubmitButton>
            </div>
          </form>
        </Card>
      )}

      {approvals.length === 0 ? (
        <EmptyState
          title="No deliverables awaiting approval"
          description="Submit creative work to track internal QA, client sign-off, revision history, and final delivery."
          action={<Button size="sm" onClick={() => setShowCreate(true)}><Plus size={14} /> Submit Deliverable</Button>}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {approvals.map((a) => {
            const history = revisions.filter((r) => r.approval_id === a.id);
            return (
              <Card key={a.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[12px] font-medium text-brand">
                      v{a.version} · {a.client_name ?? a.project_title ?? "Agency Deliverable"}
                    </div>
                    <h3 className="mt-1 text-base font-medium text-ink">{a.title}</h3>
                  </div>
                  <StatusPill value={a.status} />
                </div>

                <AssetPreview url={a.asset_url} title={a.title} />

                {a.feedback && (
                  <div className="mt-3 rounded-xl bg-surface-muted p-3 text-xs text-muted">
                    <span className="font-bold text-ink">Latest Notes:</span> {a.feedback}
                  </div>
                )}

                <div className="mt-4 space-y-2.5 border-t border-line pt-4">
                  <Input
                    value={notesById[a.id] ?? ""}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [a.id]: e.target.value }))}
                    placeholder="Add review feedback or revision instructions..."
                    className="h-9 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === a.id}
                      onClick={() => handleDecision(a.id, "pending_client")}
                    >
                      <Send size={13} /> Send to Client Review
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busyId === a.id}
                      onClick={() => handleDecision(a.id, "approved")}
                    >
                      <CheckCircle2 size={13} /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busyId === a.id}
                      onClick={() => handleDecision(a.id, "revision_requested")}
                    >
                      <RotateCcw size={13} /> Request Revision
                    </Button>
                    {a.status === "approved" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === a.id}
                        onClick={() => handleDecision(a.id, "final_delivered")}
                      >
                        Mark Final Delivered
                      </Button>
                    )}
                  </div>
                </div>

                {history.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3">
                    <div className="text-[12px] font-medium text-muted">
                      Version & Revision History ({history.length})
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {history.slice(0, 4).map((h) => (
                        <div key={h.id} className="flex items-center justify-between text-[11px] text-muted">
                          <span>
                            <b className="text-ink">v{h.version}</b> · {h.decision.replaceAll("_", " ")}
                            {h.notes ? ` — ${h.notes}` : ""}
                          </span>
                          <span>{formatShortDateTimeInTz(h.created_at)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
