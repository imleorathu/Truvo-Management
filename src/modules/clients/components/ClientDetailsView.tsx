"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { PageHeading } from "@/components/page-heading";
import {
  Button,
  Card,
  FieldLabel,
  Input,
  ParticleButton,
  Select,
  StatusPill,
  SubmitButton,
  Textarea,
  cn,
} from "@/components/ui";
import {
  addClientCommunication,
  addClientContact,
  addClientService,
  updateClientRecord,
} from "@/lib/actions";
import { formatDateInTz, formatDateTimeInTz, formatNumberStable } from "@/utils";
import { formatClientError } from "@/utils/reliability";

export type ClientTabKey =
  | "overview"
  | "projects"
  | "services"
  | "documents"
  | "communication"
  | "invoices"
  | "activity";

const TABS: ReadonlyArray<readonly [ClientTabKey, string]> = [
  ["overview", "Overview"],
  ["projects", "Projects"],
  ["services", "Services & Retainers"],
  ["documents", "Documents"],
  ["communication", "Communication"],
  ["invoices", "Invoices"],
  ["activity", "Activity"],
];

export type ClientDetailRecord = {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  industry: string | null;
  address: string | null;
  status: string;
  account_manager_id: string | null;
  contract_value: number | null;
  contract_start: string | null;
  contract_end: string | null;
  notes: string | null;
};

export type ClientContactRow = {
  id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
};

type ClientProjectRow = {
  id: string;
  title: string;
  status: string;
  priority: string | null;
  due_date: string | null;
  budget: number | null;
};

type ClientServiceRow = {
  id: string;
  name: string;
  billing_type: string;
  currency: string;
  monthly_fee: number;
  deliverables_summary: string | null;
  status: string;
};

type ClientDocumentRow = {
  id: string;
  file_name: string;
  folder: string | null;
  created_at: string;
};

type ClientCommRow = {
  id: string;
  subject: string;
  channel: string;
  summary: string;
  occurred_at: string;
};

type ClientInvoiceRow = {
  id: string;
  invoice_number: string;
  due_date: string | null;
  currency: string;
  amount: number;
  status: string;
};

type ClientActivityRow = {
  id: string;
  summary: string | null;
  action: string;
  created_at: string;
};

type MemberOption = { id: string; name: string };

type LazyTabKey = Exclude<ClientTabKey, "overview">;

function TabListSkeleton() {
  return (
    <Card className="p-5">
      <div className="animate-pulse space-y-3" role="status" aria-busy="true" aria-label="Loading tab data">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 w-full rounded-xl bg-surface-muted/70" />
        ))}
      </div>
    </Card>
  );
}

export function ClientDetailsView({
  client,
  initialContacts,
  members,
  initialTab = "overview",
  canViewInvoices = true,
}: {
  client: ClientDetailRecord;
  initialContacts: ClientContactRow[];
  members: MemberOption[];
  initialTab?: ClientTabKey;
  canViewInvoices?: boolean;
}) {
  const visibleTabs = canViewInvoices
    ? TABS
    : TABS.filter(([key]) => key !== "invoices");
  const [activeTab, setActiveTab] = useState<ClientTabKey>(initialTab);
  const [clientState, setClientState] = useState<ClientDetailRecord>(client);
  const [contacts, setContacts] = useState<ClientContactRow[]>(initialContacts);
  const [tabData, setTabData] = useState<Partial<Record<LazyTabKey, unknown[]>>>({});
  const [loadingTab, setLoadingTab] = useState<LazyTabKey | null>(null);
  const [tabErrors, setTabErrors] = useState<Partial<Record<LazyTabKey, string>>>({});

  const cacheRef = useRef<Partial<Record<LazyTabKey, unknown[]>>>({});
  const inflightRef = useRef<Partial<Record<LazyTabKey, AbortController>>>({});
  const contactFormRef = useRef<HTMLFormElement>(null);
  const serviceFormRef = useRef<HTMLFormElement>(null);
  const commFormRef = useRef<HTMLFormElement>(null);

  const fetchTab = useCallback(
    async (tab: LazyTabKey, options?: { force?: boolean; silent?: boolean }) => {
      if (!options?.force && cacheRef.current[tab] !== undefined) {
        return;
      }

      inflightRef.current[tab]?.abort();
      const controller = new AbortController();
      inflightRef.current[tab] = controller;

      if (!options?.silent) {
        setLoadingTab(tab);
      }
      setTabErrors((prev) => ({ ...prev, [tab]: undefined }));

      try {
        const res = await fetch(`/api/v1/clients/${client.id}?tab=${tab}`, {
          method: "GET",
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || "Could not load tab data.");
        }
        const items = Array.isArray(json.items) ? json.items : [];
        cacheRef.current[tab] = items;
        setTabData((prev) => ({ ...prev, [tab]: items }));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setTabErrors((prev) => ({
          ...prev,
          [tab]: formatClientError(err, "Unable to load this section right now."),
        }));
      } finally {
        if (inflightRef.current[tab] === controller) {
          delete inflightRef.current[tab];
        }
        setLoadingTab((cur) => (cur === tab ? null : cur));
      }
    },
    [client.id]
  );

  // Load initial tab immediately if user opened a deep link like ?tab=projects
  useEffect(() => {
    if (initialTab !== "overview") {
      void fetchTab(initialTab);
    }
  }, [initialTab, fetchTab]);

  // Cancel any in-flight fetches on unmount
  useEffect(() => {
    const map = inflightRef.current;
    return () => {
      Object.values(map).forEach((ctrl) => ctrl?.abort());
    };
  }, []);

  function switchTab(nextTab: ClientTabKey) {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextTab === "overview") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", nextTab);
      }
      window.history.replaceState(null, "", url.toString());
    }
    if (nextTab !== "overview") {
      void fetchTab(nextTab);
    }
  }

  function prefetchTab(tab: ClientTabKey) {
    if (tab !== "overview" && cacheRef.current[tab] === undefined && !inflightRef.current[tab]) {
      void fetchTab(tab, { silent: true });
    }
  }

  async function handleUpdateClient(formData: FormData) {
    try {
      await updateClientRecord(client.id, formData);
      setClientState((prev) => ({
        ...prev,
        name: String(formData.get("name") || prev.name).trim(),
        company: String(formData.get("company") || "").trim() || null,
        email: String(formData.get("email") || "").trim() || null,
        phone: String(formData.get("phone") || "").trim() || null,
        industry: String(formData.get("industry") || "").trim() || null,
        address: String(formData.get("address") || "").trim() || null,
        status: String(formData.get("status") || prev.status),
        account_manager_id: String(formData.get("account_manager_id") || "").trim() || null,
        contract_value: formData.get("contract_value")
          ? Number(formData.get("contract_value"))
          : null,
        contract_start: String(formData.get("contract_start") || "").trim() || null,
        contract_end: String(formData.get("contract_end") || "").trim() || null,
        notes: String(formData.get("notes") || "").trim() || null,
      }));
      delete cacheRef.current.activity;
      toast.success("Client details updated.");
    } catch (err) {
      toast.error(formatClientError(err, "Could not update client details."));
    }
  }

  async function handleAddContact(formData: FormData) {
    try {
      await addClientContact(client.id, formData);
      contactFormRef.current?.reset();
      const res = await fetch(`/api/v1/clients/${client.id}?tab=contacts`, {
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.items)) setContacts(json.items as ClientContactRow[]);
      }
      toast.success("Contact person added.");
    } catch (err) {
      toast.error(formatClientError(err, "Could not add contact."));
    }
  }

  async function handleAddService(formData: FormData) {
    try {
      await addClientService(client.id, formData);
      serviceFormRef.current?.reset();
      delete cacheRef.current.activity;
      await fetchTab("services", { force: true });
      toast.success("Service package saved.");
    } catch (err) {
      toast.error(formatClientError(err, "Could not save service package."));
    }
  }

  async function handleAddCommunication(formData: FormData) {
    try {
      await addClientCommunication(client.id, formData);
      commFormRef.current?.reset();
      await fetchTab("communication", { force: true });
      toast.success("Communication log saved.");
    } catch (err) {
      toast.error(formatClientError(err, "Could not save communication log."));
    }
  }

  const projects = (tabData.projects ?? []) as ClientProjectRow[];
  const services = (tabData.services ?? []) as ClientServiceRow[];
  const docs = (tabData.documents ?? []) as ClientDocumentRow[];
  const comms = (tabData.communication ?? []) as ClientCommRow[];
  const invoices = (tabData.invoices ?? []) as ClientInvoiceRow[];
  const activity = (tabData.activity ?? []) as ClientActivityRow[];

  const renderTabError = (tab: LazyTabKey) => {
    const message = tabErrors[tab];
    if (!message) return null;
    return (
      <Card className="p-6 text-center">
        <p className="text-xs text-muted">{message}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mt-3"
          onClick={() => void fetchTab(tab, { force: true })}
        >
          <RefreshCw size={13} /> Retry
        </Button>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-bold text-muted">
        <Link href="/clients" className="inline-flex items-center gap-1 hover:text-brand">
          <ArrowLeft size={14} /> Back to Clients
        </Link>
      </div>

      <PageHeading
        title={clientState.name}
        description={`${clientState.company ?? "Client account"} · ${clientState.industry ?? "Digital Agency Client"}`}
        action={<StatusPill value={clientState.status} />}
      />

      {/* Instant Client-Side Tabs with Hover Prefetch */}
      <div
        role="tablist"
        aria-label="Client sections"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5"
      >
        {visibleTabs.map(([key, label]) => {
          const isActive = activeTab === key;
          const cachedCount =
            key !== "overview" && cacheRef.current[key] !== undefined
              ? cacheRef.current[key]?.length
              : undefined;

          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => switchTab(key)}
              onMouseEnter={() => prefetchTab(key)}
              onFocus={() => prefetchTab(key)}
              className={cn(
                "apple-press rounded-xl px-3.5 py-2 text-xs font-bold transition",
                isActive
                  ? "bg-brand text-[#080808]"
                  : "text-muted hover:bg-surface-muted hover:text-ink"
              )}
            >
              {label}
              {cachedCount !== undefined && (
                <span className={cn("ml-1.5 text-[10px]", isActive ? "text-[#080808]/75" : "text-muted")}>
                  ({cachedCount})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
          <Card className="p-6">
            <h2 className="text-sm font-medium text-ink">Edit Client Details</h2>
            <form action={handleUpdateClient} className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <FieldLabel>Client Name *</FieldLabel>
                <Input name="name" defaultValue={clientState.name} required />
              </div>
              <div>
                <FieldLabel>Company</FieldLabel>
                <Input name="company" defaultValue={clientState.company ?? ""} />
              </div>
              <div>
                <FieldLabel>Email</FieldLabel>
                <Input name="email" type="email" defaultValue={clientState.email ?? ""} />
              </div>
              <div>
                <FieldLabel>Phone</FieldLabel>
                <Input name="phone" defaultValue={clientState.phone ?? ""} />
              </div>
              <div>
                <FieldLabel>Industry</FieldLabel>
                <Input name="industry" defaultValue={clientState.industry ?? ""} />
              </div>
              <div>
                <FieldLabel>Status</FieldLabel>
                <Select name="status" defaultValue={clientState.status}>
                  {["lead", "active", "inactive", "completed", "archived"].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Account Manager</FieldLabel>
                <Select name="account_manager_id" defaultValue={clientState.account_manager_id ?? ""}>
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
                <Input
                  name="contract_value"
                  type="number"
                  step="0.01"
                  defaultValue={clientState.contract_value ?? ""}
                />
              </div>
              <div className="md:col-span-2">
                <FieldLabel>Address</FieldLabel>
                <Input name="address" defaultValue={clientState.address ?? ""} />
              </div>
              <div>
                <FieldLabel>Contract Start</FieldLabel>
                <Input name="contract_start" type="date" defaultValue={clientState.contract_start ?? ""} />
              </div>
              <div>
                <FieldLabel>Contract End</FieldLabel>
                <Input name="contract_end" type="date" defaultValue={clientState.contract_end ?? ""} />
              </div>
              <div className="md:col-span-2">
                <FieldLabel>Account Notes</FieldLabel>
                <Textarea name="notes" rows={3} defaultValue={clientState.notes ?? ""} />
              </div>
              <div className="flex justify-end md:col-span-2">
                <ParticleButton type="submit" pendingLabel="Updating..." successLabel="Updated">
                  Update Client
                </ParticleButton>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="text-sm font-medium text-ink">Contact Persons</h2>
            <div className="mt-4 space-y-2.5">
              {contacts.length === 0 ? (
                <p className="text-xs text-muted">No secondary contacts added yet.</p>
              ) : (
                contacts.map((ct) => (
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
            <form
              ref={contactFormRef}
              action={handleAddContact}
              className="mt-5 space-y-3 border-t border-line pt-4"
            >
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

      {activeTab === "projects" &&
        (tabErrors.projects ? (
          renderTabError("projects")
        ) : loadingTab === "projects" && tabData.projects === undefined ? (
          <TabListSkeleton />
        ) : (
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="text-sm font-medium text-ink">Client Projects ({projects.length})</div>
              <Link
                href="/projects?new=1"
                className="rounded-xl bg-brand px-3 py-1.5 text-xs font-medium text-[#080808]"
              >
                + New Project
              </Link>
            </div>
            <div className="divide-y divide-line">
              {projects.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">
                  No projects linked to this client yet.
                </div>
              ) : (
                projects.map((p) => (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}`}
                    className="flex items-center justify-between px-5 py-4 hover:bg-surface-muted"
                  >
                    <div>
                      <div className="text-sm font-bold text-ink">{p.title}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        Due {p.due_date ?? "Not set"} · Budget{" "}
                        {p.budget ? `LKR ${formatNumberStable(Number(p.budget))}` : "—"}
                      </div>
                    </div>
                    <StatusPill value={p.status} />
                  </Link>
                ))
              )}
            </div>
          </Card>
        ))}

      {activeTab === "services" &&
        (tabErrors.services ? (
          renderTabError("services")
        ) : loadingTab === "services" && tabData.services === undefined ? (
          <TabListSkeleton />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
            <Card className="overflow-hidden">
              <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
                Purchased Services & Retainers ({services.length})
              </div>
              <div className="divide-y divide-line">
                {services.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted">
                    No services or retainers recorded yet.
                  </div>
                ) : (
                  services.map((s) => (
                    <div key={s.id} className="flex items-start justify-between gap-4 px-5 py-4">
                      <div>
                        <div className="text-sm font-bold text-ink">{s.name}</div>
                        <div className="mt-0.5 text-xs text-muted">
                          {s.billing_type} · {s.currency}{" "}
                          {formatNumberStable(Number(s.monthly_fee))} / mo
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
              <form ref={serviceFormRef} action={handleAddService} className="mt-4 space-y-3">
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
                <Textarea
                  name="deliverables_summary"
                  rows={3}
                  placeholder="Included deliverables (e.g. 12 posts, 4 reels, monthly report)"
                />
                <ParticleButton type="submit" className="w-full" pendingLabel="Saving..." successLabel="Saved">
                  Save Package
                </ParticleButton>
              </form>
            </Card>
          </div>
        ))}

      {activeTab === "documents" &&
        (tabErrors.documents ? (
          renderTabError("documents")
        ) : loadingTab === "documents" && tabData.documents === undefined ? (
          <TabListSkeleton />
        ) : (
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <span className="text-sm font-medium text-ink">Client Documents ({docs.length})</span>
              <Link href="/files" className="text-xs font-bold text-brand hover:underline">
                Manage in File Manager
              </Link>
            </div>
            <div className="divide-y divide-line">
              {docs.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">
                  No files tagged to this client yet.
                </div>
              ) : (
                docs.map((f) => (
                  <div key={f.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                    <span className="font-bold text-ink">{f.file_name}</span>
                    <span className="text-muted">
                      {f.folder ?? "General"} · {formatDateInTz(f.created_at)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        ))}

      {activeTab === "communication" &&
        (tabErrors.communication ? (
          renderTabError("communication")
        ) : loadingTab === "communication" && tabData.communication === undefined ? (
          <TabListSkeleton />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
            <Card className="overflow-hidden">
              <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
                Communication History
              </div>
              <div className="divide-y divide-line">
                {comms.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted">
                    No communication logs yet.
                  </div>
                ) : (
                  comms.map((c) => (
                    <div key={c.id} className="px-5 py-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-ink">{c.subject}</span>
                        <StatusPill value={c.channel} />
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-muted">{c.summary}</p>
                      <div className="mt-1 text-[10px] text-muted">
                        {formatDateTimeInTz(c.occurred_at)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
            <Card className="p-5">
              <h3 className="text-sm font-medium text-ink">Log Client Communication</h3>
              <form ref={commFormRef} action={handleAddCommunication} className="mt-4 space-y-3">
                <Select name="channel" defaultValue="meeting">
                  <option value="meeting">Meeting</option>
                  <option value="email">Email</option>
                  <option value="call">Phone Call</option>
                  <option value="whatsapp">WhatsApp / Chat</option>
                </Select>
                <Input name="subject" required placeholder="Subject" />
                <Textarea
                  name="summary"
                  required
                  rows={4}
                  placeholder="Meeting notes, action items, decisions..."
                />
                <ParticleButton type="submit" className="w-full" pendingLabel="Saving..." successLabel="Saved">
                  Save Log
                </ParticleButton>
              </form>
            </Card>
          </div>
        ))}

      {activeTab === "invoices" &&
        (tabErrors.invoices ? (
          renderTabError("invoices")
        ) : loadingTab === "invoices" && tabData.invoices === undefined ? (
          <TabListSkeleton />
        ) : (
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <span className="text-sm font-medium text-ink">
                Client Invoices ({invoices.length})
              </span>
              <Link
                href="/invoices?new=1"
                className="rounded-xl bg-brand px-3 py-1.5 text-xs font-medium text-[#080808]"
              >
                + Create Invoice
              </Link>
            </div>
            <div className="divide-y divide-line">
              {invoices.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted">
                  No invoices issued for this client yet.
                </div>
              ) : (
                invoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between px-5 py-4 text-xs">
                    <div>
                      <div className="font-bold text-ink">{inv.invoice_number}</div>
                      <div className="text-muted">Due {inv.due_date ?? "—"}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-medium text-ink">
                        {inv.currency} {formatNumberStable(Number(inv.amount))}
                      </span>
                      <StatusPill value={inv.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        ))}

      {activeTab === "activity" &&
        (tabErrors.activity ? (
          renderTabError("activity")
        ) : loadingTab === "activity" && tabData.activity === undefined ? (
          <TabListSkeleton />
        ) : (
          <Card className="divide-y divide-line">
            {activity.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted">
                No recorded activity for this client yet.
              </div>
            ) : (
              activity.map((a) => (
                <div key={a.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                  <span className="font-semibold text-ink">{a.summary ?? a.action}</span>
                  <span className="text-muted">{formatDateTimeInTz(a.created_at)}</span>
                </div>
              ))
            )}
          </Card>
        ))}
    </div>
  );
}
