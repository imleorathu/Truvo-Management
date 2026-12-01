"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createClientRecord, deleteClientRecord } from "@/lib/actions";
import { Button, Card, EmptyState, FieldLabel, Input, ParticleButton, Select, StatusPill, Textarea } from "@/components/ui";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { ArrowUpRight, Plus, Search, Trash2, Building2 } from "lucide-react";
import { toast } from "sonner";
import { formatNumberStable } from "@/utils";

type ClientRow = {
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
};

type MemberOption = { id: string; name: string };

const STATUSES = ["all", "lead", "active", "inactive", "completed", "archived"];

export function ClientsWorkspace({
  clients,
  members,
  openNewDefault = false,
}: {
  clients: ClientRow[];
  members: MemberOption[];
  openNewDefault?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(openNewDefault);
  const [busy, setBusy] = useState(false);

  const memberMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m.name])),
    [members]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company ?? "").toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q) ||
        (c.industry ?? "").toLowerCase().includes(q)
      );
    });
  }, [clients, query, statusFilter]);

  async function handleCreate(formData: FormData) {
    setBusy(true);
    try {
      await createClientRecord(formData);
      toast.success("Client added to CRM.");
      setShowCreate(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Could not create client.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete client "${name}"? This cannot be undone.`)) return;
    try {
      await deleteClientRecord(id);
      toast.success("Client removed.");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          id="clients-status-filter"
          value={statusFilter}
          onChange={setStatusFilter}
          options={STATUSES.map((s) => ({
            value: s,
            label: s.charAt(0).toUpperCase() + s.slice(1),
          }))}
        />

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search clients..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus size={15} /> {showCreate ? "Close" : "New Client"}
          </Button>
        </div>
      </div>

      {/* Create Client Form */}
      {showCreate && (
        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">Add New Client</h2>
          <p className="mt-0.5 text-xs text-muted">
            Capture company profile, contract details, and assign an account manager.
          </p>
          <form action={handleCreate} className="mt-5 grid gap-4 md:grid-cols-3">
            <div>
              <FieldLabel>Client Name *</FieldLabel>
              <Input name="name" required placeholder="e.g. Ceylon Coffee Co." />
            </div>
            <div>
              <FieldLabel>Company Legal Name</FieldLabel>
              <Input name="company" placeholder="Ceylon Coffee (Pvt) Ltd" />
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <Select name="status" defaultValue="active">
                <option value="lead">Lead</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Email</FieldLabel>
              <Input name="email" type="email" placeholder="contact@client.com" />
            </div>
            <div>
              <FieldLabel>Phone</FieldLabel>
              <Input name="phone" placeholder="+94 77 000 0000" />
            </div>
            <div>
              <FieldLabel>Industry</FieldLabel>
              <Input name="industry" placeholder="F&B, Real Estate, Fashion..." />
            </div>
            <div>
              <FieldLabel>Account Manager</FieldLabel>
              <Select name="account_manager_id" defaultValue="">
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Contract Value (LKR)</FieldLabel>
              <Input name="contract_value" type="number" step="0.01" placeholder="250000" />
            </div>
            <div>
              <FieldLabel>Address</FieldLabel>
              <Input name="address" placeholder="Colombo, Sri Lanka" />
            </div>
            <div>
              <FieldLabel>Contract Start</FieldLabel>
              <Input name="contract_start" type="date" />
            </div>
            <div>
              <FieldLabel>Contract End</FieldLabel>
              <Input name="contract_end" type="date" />
            </div>
            <div>
              <FieldLabel>Client Logo URL (optional)</FieldLabel>
              <Input name="logo_url" type="url" placeholder="https://..." />
            </div>
            <div className="md:col-span-3">
              <FieldLabel>Account Notes</FieldLabel>
              <Textarea name="notes" rows={2} placeholder="Key brand guidelines, goals, preferences..." />
            </div>
            <div className="flex justify-end gap-2 md:col-span-3">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <ParticleButton type="submit" disabled={busy} pendingLabel="Saving..." successLabel="Saved">
                Save Client
              </ParticleButton>
            </div>
          </form>
        </Card>
      )}

      {/* Client Cards / Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No clients match this filter"
          description="Create your first client profile to track contacts, retainers, projects, documents, and billing."
          action={
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus size={14} /> Add Client
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-surface-muted text-[12px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3.5">Client & Company</th>
                  <th className="px-5 py-3.5">Industry</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Account Manager</th>
                  <th className="px-5 py-3.5">Contract Value</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((c) => (
                  <tr key={c.id} className="transition hover:bg-surface-muted/60">
                    <td className="px-5 py-4">
                      <Link href={`/clients/${c.id}`} className="group flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/12 font-medium text-brand">
                          <Building2 size={16} />
                        </div>
                        <div>
                          <div className="font-bold text-ink group-hover:text-brand">
                            {c.name}
                          </div>
                          <div className="text-[11px] text-muted">
                            {c.company ?? "—"}
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-muted">{c.industry ?? "—"}</td>
                    <td className="px-5 py-4">
                      <div className="text-ink">{c.email ?? "—"}</div>
                      <div className="text-[11px] text-muted">{c.phone ?? ""}</div>
                    </td>
                    <td className="px-5 py-4 text-ink">
                      {c.account_manager_id ? memberMap[c.account_manager_id] ?? "Assigned" : "Unassigned"}
                    </td>
                    <td className="px-5 py-4 font-bold text-ink">
                      {c.contract_value ? `LKR ${formatNumberStable(Number(c.contract_value))}` : "—"}
                    </td>
                    <td className="px-5 py-4">
                      <StatusPill value={c.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/clients/${c.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-bold text-ink hover:border-brand hover:text-brand"
                        >
                          Open <ArrowUpRight size={12} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id, c.name)}
                          className="rounded-lg p-1.5 text-muted hover:bg-brand/10 hover:text-brand"
                          title="Delete client"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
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
