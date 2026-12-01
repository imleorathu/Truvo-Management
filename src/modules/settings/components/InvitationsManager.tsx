"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  Check,
  Copy,
  Link2,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button, Card, FieldLabel, Input, StatusPill } from "@/components/ui";
import { formatDateInTz } from "@/utils";

type InvitationItem = {
  id: string;
  email: string;
  fullName: string | null;
  role: string;
  personalMessage: string | null;
  status: "pending" | "accepted" | "expired" | "revoked";
  invitedByName: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

type OptionItem = { id: string; name: string };

export function InvitationsManager({
  actorRole,
  departments = [],
  projects = [],
  clients = [],
}: {
  actorRole: string;
  departments?: OptionItem[];
  projects?: OptionItem[];
  clients?: OptionItem[];
}) {
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<{ email: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Form fields
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("member");
  const [departmentId, setDepartmentId] = useState("");
  const [clientId, setClientId] = useState("");
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [personalMessage, setPersonalMessage] = useState("");
  const [expirationHours, setExpirationHours] = useState("72");

  const isOwner = actorRole === "owner";

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/invitations?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setInvitations(data.invitations ?? []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  function openInviteModal(presetRole: "member" | "client") {
    setRole(presetRole);
    setEmail("");
    setFullName("");
    setDepartmentId("");
    setClientId("");
    setSelectedProjects([]);
    setPersonalMessage("");
    setExpirationHours("72");
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim(),
          role,
          departmentId: departmentId || null,
          clientId: role === "client" && clientId ? clientId : null,
          projectIds: selectedProjects,
          personalMessage: personalMessage.trim() || null,
          expirationHours: Number(expirationHours),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create invitation.");
        return;
      }
      setGeneratedLink({ email: data.invitation.email, url: data.inviteUrl });
      setModalOpen(false);
      toast.success("Invitation link generated. Copy and share it directly.");
      void loadInvitations();
    } catch {
      toast.error("Network error creating invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAction(id: string, action: "revoke" | "regenerate", itemEmail: string) {
    try {
      const res = await fetch(`/api/invitations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? `Could not ${action} invitation.`);
        return;
      }
      if (action === "regenerate" && data.inviteUrl) {
        setGeneratedLink({ email: itemEmail, url: data.inviteUrl });
        toast.success("Replacement invitation link generated.");
      } else {
        toast.success("Invitation revoked immediately.");
      }
      void loadInvitations();
    } catch {
      toast.error("Network error updating invitation.");
    }
  }

  async function copyUrl(url: string) {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Invitation link copied to clipboard.");
    setTimeout(() => setCopied(false), 2000);
  }

  async function shareUrl(url: string, targetEmail: string) {
    if (navigator.share) {
      await navigator.share({
        title: "TRUVO Workspace Invitation",
        text: `Join our TRUVO workspace (${targetEmail})`,
        url,
      });
    } else {
      await copyUrl(url);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-medium text-ink">Owner-Controlled Invitations</h3>
          <p className="text-[13px] text-secondary">
            Generate secure single-use links for team members and clients — no email verification OTP required.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => openInviteModal("member")}>
            <UserPlus size={14} /> Invite Team Member
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => openInviteModal("client")}>
            <Link2 size={14} /> Invite Client
          </Button>
        </div>
      </div>

      {generatedLink && (
        <Card className="border-[#FA3002]/40 bg-[#FA3002]/5 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[13px] font-medium text-ink">
                One-time invitation link ready for {generatedLink.email}
              </div>
              <code className="block break-all rounded-[6px] bg-white px-2.5 py-1.5 font-mono text-[12px] text-[#080808]">
                {generatedLink.url}
              </code>
              <p className="flex items-center gap-1.5 pt-1 text-[12px] text-secondary">
                <ShieldAlert size={13} className="shrink-0 text-[#FA3002]" />
                Email verification is disabled by design — anyone with this link can accept it. Share directly and do not post publicly.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" onClick={() => copyUrl(generatedLink.url)}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "Copied" : "Copy Link"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => shareUrl(generatedLink.url, generatedLink.email)}
              >
                <Share2 size={14} /> Share
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by email, name, or role..."
              className="h-9 w-full rounded-[8px] border border-line bg-surface pl-8 pr-3 text-[13px] text-ink outline-none focus:border-ink"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["all", "pending", "accepted", "expired", "revoked"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-[7px] px-2.5 py-1 text-[12px] font-medium capitalize transition ${
                  statusFilter === st
                    ? "bg-[#080808] text-[#F4F4F2]"
                    : "border border-line text-secondary hover:bg-surface-muted"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Invitee</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Invited By</th>
                <th className="px-4 py-3 font-medium">Expires</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-muted">
                    Loading invitations...
                  </td>
                </tr>
              ) : invitations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-muted">
                    No invitations match your filter. Click &ldquo;Invite Team Member&rdquo; or &ldquo;Invite Client&rdquo; to generate a secure link.
                  </td>
                </tr>
              ) : (
                invitations.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-ink">{item.fullName || "Pending user"}</div>
                      <div className="text-[12px] text-muted">{item.email}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill value={item.role} />
                    </td>
                    <td className="px-4 py-3.5 text-secondary">{item.invitedByName}</td>
                    <td className="px-4 py-3.5 font-mono text-[12px] text-muted">
                      {formatDateInTz(item.expiresAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill value={item.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {item.status !== "accepted" && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAction(item.id, "regenerate", item.email)}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-line px-2 py-1 text-[12px] text-ink hover:bg-surface-muted"
                            title="Generate replacement link"
                          >
                            <RefreshCw size={12} /> Replace
                          </button>
                          {item.status === "pending" && (
                            <button
                              type="button"
                              onClick={() => handleAction(item.id, "revoke", item.email)}
                              className="inline-flex items-center gap-1 rounded-[6px] border border-[#FA3002]/30 px-2 py-1 text-[12px] text-[#FA3002] hover:bg-[#FA3002]/10"
                            >
                              <Ban size={12} /> Revoke
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[480px] rounded-[16px] border border-line bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h4 className="text-[16px] font-medium text-ink">
                {role === "client" ? "Invite Client" : "Invite Team Member"}
              </h4>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-muted hover:bg-surface-muted hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel>Full name</FieldLabel>
                  <Input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Fernando"
                  />
                </div>
                <div>
                  <FieldLabel>Email address</FieldLabel>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@truvo.agency"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel>Role</FieldLabel>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="h-10 w-full rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-ink"
                  >
                    <option value="member">Team Member</option>
                    <option value="manager">Project Manager</option>
                    <option value="admin">Admin</option>
                    <option value="client">Client</option>
                    {isOwner && <option value="owner">Owner</option>}
                  </select>
                </div>
                <div>
                  <FieldLabel>Expiration</FieldLabel>
                  <select
                    value={expirationHours}
                    onChange={(e) => setExpirationHours(e.target.value)}
                    className="h-10 w-full rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-ink"
                  >
                    <option value="24">24 hours</option>
                    <option value="72">72 hours (default)</option>
                    <option value="168">7 days</option>
                  </select>
                </div>
              </div>

              {departments.length > 0 && role !== "client" && (
                <div>
                  <FieldLabel>Department (optional)</FieldLabel>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="h-10 w-full rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-ink"
                  >
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {clients.length > 0 && role === "client" && (
                <div>
                  <FieldLabel>Client account</FieldLabel>
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="h-10 w-full rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-ink"
                  >
                    <option value="">Select client...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {projects.length > 0 && (
                <div>
                  <FieldLabel>Project access (optional)</FieldLabel>
                  <div className="max-h-28 space-y-1 overflow-y-auto rounded-[8px] border border-line p-2">
                    {projects.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-[12px] text-ink">
                        <input
                          type="checkbox"
                          checked={selectedProjects.includes(p.id)}
                          onChange={(e) =>
                            setSelectedProjects((prev) =>
                              e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                            )
                          }
                        />
                        {p.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <FieldLabel>Personal message (optional)</FieldLabel>
                <Input
                  value={personalMessage}
                  onChange={(e) => setPersonalMessage(e.target.value)}
                  placeholder="Welcome to TRUVO!"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  loading={submitting}
                  loadingText="Generating link..."
                >
                  Generate Invitation Link
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
