"use client";

import { useState } from "react";
import { createInvite } from "@/lib/actions";
import { toast } from "sonner";
import { Copy, UserPlus } from "lucide-react";

const ROLES = [
  "admin",
  "project_manager",
  "department_manager",
  "account_manager",
  "finance_manager",
  "member",
  "freelancer",
  "client",
];

export function InviteMemberForm({
  clients = [],
}: {
  clients?: { id: string; name: string }[];
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [clientId, setClientId] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const inviteLink = await createInvite(email, role, clientId || undefined);
      setLink(inviteLink);
      setEmail("");
      toast.success("Invitation link created.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not create invite.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
      <div className="flex items-center gap-2">
        <UserPlus size={18} className="text-brand" />
        <h2 className="text-sm font-bold text-ink">Invite team member or client</h2>
      </div>
      <p className="mt-1 text-xs text-muted">
        Generates a 7-day single-use signup link bound to the invitee&apos;s email and role.
      </p>
      <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-4">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="teammate@truvo.agency"
          className="rounded-xl border border-line bg-surface-muted px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand sm:col-span-2"
        />
        <select
          aria-label="Invitee workspace role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-xl border border-line bg-surface-muted px-3 py-2.5 text-sm capitalize text-ink outline-none focus:border-brand"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <button
          disabled={busy}
          className="rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-[#080808] hover:bg-brand-hover disabled:opacity-60"
        >
          {busy ? "Creating..." : "Create invite"}
        </button>
        {role === "client" && clients.length > 0 && (
          <select
            aria-label="Linked client organization"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            required
            className="rounded-xl border border-line bg-surface-muted px-3 py-2.5 text-sm text-ink outline-none focus:border-brand sm:col-span-4"
          >
            <option value="">Select linked client organization *</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </form>
      {link && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand/10 p-3 text-xs">
          <span className="truncate font-mono text-ink">{link}</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(link);
              toast.success("Copied invite link");
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#080808] px-3 py-1.5 font-bold text-[#F4F4F2]"
          >
            <Copy size={13} /> Copy
          </button>
        </div>
      )}
    </div>
  );
}
