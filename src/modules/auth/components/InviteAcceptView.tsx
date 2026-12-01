"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { TruvoLogo } from "@/components/brand/truvo-logo";
import { formatDateTimeInTz } from "@/utils";

type VerifyResponse = {
  valid: boolean;
  status: "pending" | "accepted" | "expired" | "revoked" | "invalid" | "rate_limited";
  email?: string;
  fullName?: string | null;
  role?: string;
  organizationName?: string;
  personalMessage?: string | null;
  expiresAt?: string;
  existingAccount?: boolean;
};

export function InviteAcceptView({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [invite, setInvite] = useState<VerifyResponse | null>(null);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/invitations/verify?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((data: VerifyResponse) => {
        if (!active) return;
        setInvite(data);
        if (data.fullName) setFullName(data.fullName);
      })
      .catch(() => {
        if (active) setInvite({ valid: false, status: "invalid" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    if (!invite?.valid) return;

    if (!invite.existingAccount) {
      if (password.length < 8) {
        toast.error("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        toast.error("Passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          fullName: fullName.trim() || undefined,
          password: password || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not accept invitation.");
        return;
      }
      toast.success("Invitation accepted. Opening your TRUVO workspace...");
      window.location.assign(data.redirectTo || "/dashboard");
    } catch {
      toast.error("Network error while accepting invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-[#F4F4F2] text-[#080808] lg:grid-cols-[1.05fr_.95fr]">
      <section className="hidden flex-col justify-between bg-[#080808] p-12 text-[#F4F4F2] lg:flex">
        <TruvoLogo variant="full" surface="dark" size="md" />
        <div className="max-w-lg space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[12px] text-neutral-300">
            <ShieldCheck size={14} className="text-[#FA3002]" />
            Owner-Controlled Workspace Access
          </div>
          <h1 className="text-[38px] font-medium leading-tight tracking-tight text-[#F4F4F2]">
            Join your team inside TRUVO immediately
          </h1>
          <p className="text-[15px] leading-6 text-neutral-400">
            Accept your single-use invitation link to establish your workspace session with pre-assigned role permissions — no email verification codes required.
          </p>
        </div>
        <div className="font-mono text-[12px] text-neutral-500">
          TRUVO Workspace · Secure Single-Use Invitation
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[440px] rounded-[16px] border border-[#E5E5E0] bg-white p-8 shadow-sm">
          <div className="mb-6 lg:hidden">
            <TruvoLogo variant="full" surface="light" size="sm" />
          </div>

          {loading ? (
            <div className="space-y-3 py-8 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#FA3002] border-t-transparent" />
              <p className="text-[13px] text-neutral-500">Validating invitation link...</p>
            </div>
          ) : !invite || !invite.valid ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FA3002]/10 text-[#FA3002]">
                  {invite?.status === "accepted" ? (
                    <CheckCircle2 size={20} />
                  ) : invite?.status === "expired" ? (
                    <Clock size={20} />
                  ) : (
                    <XCircle size={20} />
                  )}
                </div>
                <div>
                  <h2 className="text-[20px] font-medium text-[#080808]">
                    {invite?.status === "accepted"
                      ? "Invitation already used"
                      : invite?.status === "expired"
                      ? "Invitation expired"
                      : invite?.status === "revoked"
                      ? "Invitation revoked"
                      : "Invalid invitation link"}
                  </h2>
                  <p className="text-[13px] text-neutral-500">
                    {invite?.status === "accepted"
                      ? "This single-use link has already been accepted. Sign in with your account."
                      : invite?.status === "expired"
                      ? "This invitation has passed its expiration time. Ask your workspace Owner to generate a replacement link."
                      : invite?.status === "revoked"
                      ? "The workspace Owner revoked this invitation. Contact them if you still need access."
                      : "Check that you copied the complete URL or contact your workspace Owner for a new link."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <Link
                  href="/login"
                  className="flex h-10 items-center justify-center gap-2 rounded-[8px] bg-[#080808] px-4 text-[14px] font-medium text-[#F4F4F2] hover:bg-neutral-800"
                >
                  Go to Sign In <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FA3002]/10 px-2.5 py-0.5 text-[12px] font-medium capitalize text-[#FA3002]">
                  {(invite.role ?? "member").replaceAll("_", " ")} invitation
                </span>
                <h2 className="mt-2.5 text-[24px] font-medium text-[#080808]">
                  Welcome to {invite.organizationName}
                </h2>
                <p className="mt-1 text-[13px] text-neutral-500">
                  Invited email: <span className="font-medium text-[#080808]">{invite.email}</span>
                </p>
              </div>

              {invite.personalMessage && (
                <div className="rounded-[10px] border border-[#E5E5E0] bg-[#F4F4F2] p-3.5 text-[13px] text-neutral-700">
                  &ldquo;{invite.personalMessage}&rdquo;
                </div>
              )}

              {invite.expiresAt && (
                <div className="flex items-center gap-2 text-[12px] text-neutral-500">
                  <Clock size={13} />
                  Expires {formatDateTimeInTz(invite.expiresAt)}
                </div>
              )}

              <form onSubmit={handleAccept} className="space-y-4">
                {!invite.existingAccount && (
                  <div>
                    <label className="mb-1.5 block text-[13px] text-neutral-600">Full name</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none focus:border-[#080808]"
                      placeholder="Your full name"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-[13px] text-neutral-600">
                    {invite.existingAccount ? "Existing account password" : "Set password"}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none focus:border-[#080808]"
                    placeholder="Minimum 8 characters"
                  />
                </div>

                {!invite.existingAccount && (
                  <div>
                    <label className="mb-1.5 block text-[13px] text-neutral-600">
                      Confirm password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none focus:border-[#080808]"
                      placeholder="Re-enter password"
                    />
                  </div>
                )}

                <div className="flex items-start gap-2 rounded-[8px] bg-[#F4F4F2] p-3 text-[12px] text-neutral-600">
                  <ShieldAlert size={14} className="mt-0.5 shrink-0 text-[#FA3002]" />
                  <span>
                    This invitation is single-use and bound to <strong>{invite.email}</strong>. Clicking Accept creates your session immediately.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-[#FA3002] px-4 text-[14px] font-medium text-[#080808] transition hover:brightness-95 disabled:opacity-50"
                >
                  {submitting
                    ? "Activating access..."
                    : invite.existingAccount
                    ? "Accept Invitation & Join Workspace"
                    : "Accept Invitation & Enter TRUVO"}
                  <ArrowRight size={16} />
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
