"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { TruvoLogo } from "@/components/brand/truvo-logo";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { useAuth } from "../hooks/useAuth";
import { PasswordResetForm } from "./PasswordResetForm";

const PREVIEW_ROWS = [
  { client: "Ceylon Roasters", deliverable: "Q4 Launch Reels (v2)", status: "Client review", due: "14 Dec", active: true },
  { client: "Kandy Textile Co.", deliverable: "Brand Identity System", status: "Approved", due: "18 Dec", active: false },
  { client: "Harbour Hotels", deliverable: "Paid Media Retainer", status: "In progress", due: "22 Dec", active: false },
];

export function LoginForm() {
  const { mode, setMode, loading, notice, invite, clearInvite, login, signUp, resetPassword } = useAuth();
  const [name, setName] = useState("");
  const [org, setOrg] = useState("TRUVO");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (invite?.valid && invite.email) {
      setEmail(invite.email);
    }
    if (invite?.valid && invite.organizationName) {
      setOrg(invite.organizationName);
    }
  }, [invite]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "login") {
      await login(email, password);
    } else if (mode === "signup") {
      await signUp(name, org, email, password);
    }
  }

  return (
    <main className="grid min-h-screen bg-[#F4F4F2] text-[#080808] lg:grid-cols-[1.15fr_.85fr]">
      <section className="hidden flex-col justify-between bg-[#080808] p-12 text-[#F4F4F2] lg:flex">
        <div>
          <TruvoLogo variant="full" surface="dark" size="md" />
        </div>

        <div className="max-w-xl space-y-8">
          <div className="space-y-4">
            <h1 className="type-display text-[44px] font-medium text-[#F4F4F2]">
              Agency projects, attendance, approvals, and billing in one ledger
            </h1>
            <p className="max-w-md text-[15px] leading-6 text-neutral-400">
              Built for TRUVO creative, account, operations, and finance teams to run delivery from brief to paid invoice.
            </p>
          </div>

          <div className="overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#141414]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3">
              <span className="text-[13px] font-medium text-[#F4F4F2]">Active delivery schedule</span>
              <span className="font-mono text-[12px] text-neutral-500">TRUVO Studio</span>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {PREVIEW_ROWS.map((r) => (
                <div key={r.deliverable} className="flex items-center justify-between px-5 py-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-medium text-[#F4F4F2]">{r.deliverable}</div>
                    <div className="text-[12px] text-neutral-500">{r.client}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-[12px] text-neutral-300">
                      <span className={`h-1.5 w-1.5 rounded-full ${r.active ? "bg-brand" : "bg-neutral-500"}`} />
                      {r.status}
                    </span>
                    <span className="w-14 text-right font-mono text-[12px] text-neutral-500">
                      {r.due}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[12px] text-neutral-500">
          <span>TRUVO Workspace</span>
          <span>Colombo · Studio Operations</span>
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px] rounded-[16px] border border-line bg-white p-8 shadow-soft">
          <div className="mb-6 lg:hidden">
            <TruvoLogo variant="full" surface="light" size="sm" />
          </div>

          {mode !== "reset" && (
            <div className="mb-6">
              <SegmentedControl
                id="auth-mode"
                value={mode}
                onChange={(v) => setMode(v)}
                options={[
                  { value: "login", label: "Sign in" },
                  { value: "signup", label: "Create account" },
                ]}
              />
            </div>
          )}

          <div className="mb-6">
            <h2 className="type-title text-[24px] font-medium text-[#080808]">
              {mode === "login"
                ? "Sign in to TRUVO"
                : mode === "signup"
                ? invite?.valid
                  ? `Join ${invite.organizationName ?? "TRUVO"}`
                  : "Create workspace account"
                : "Reset password"}
            </h2>
            <p className="mt-1 text-[13px] text-neutral-500">
              {mode === "login"
                ? "Enter your email and password to open the workspace"
                : mode === "signup"
                ? invite?.valid
                  ? `Invited as ${(invite.role ?? "member").replaceAll("_", " ")} (${invite.email})`
                  : "Start a workspace or join using an invitation link"
                : "Enter your account email to receive a reset link"}
            </p>
          </div>

          {notice ? (
            <div className="mb-5 space-y-2 rounded-[8px] border border-brand/30 bg-brand/5 p-3 text-[13px] leading-5 text-[#080808]">
              <div>{notice}</div>
              {invite && !invite.valid && (
                <button
                  type="button"
                  onClick={clearInvite}
                  className="text-[12px] font-medium text-brand-ink underline"
                >
                  Clear invite link and continue normally
                </button>
              )}
            </div>
          ) : null}

          {mode === "reset" ? (
            <PasswordResetForm
              loading={loading}
              onSubmit={resetPassword}
              onBack={() => setMode("login")}
            />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <>
                  <div>
                    <label className="mb-1.5 block text-[13px] text-neutral-600">Full name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors focus:border-[#080808]"
                      placeholder="Anantharasa Rathursikan"
                    />
                  </div>
                  {!invite?.valid && (
                    <div>
                      <label className="mb-1.5 block text-[13px] text-neutral-600">Organization</label>
                      <input
                        required
                        value={org}
                        onChange={(e) => setOrg(e.target.value)}
                        className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors focus:border-[#080808]"
                        placeholder="TRUVO"
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="mb-1.5 block text-[13px] text-neutral-600">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  readOnly={mode === "signup" && Boolean(invite?.valid && invite.email)}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors read-only:bg-[#F4F4F2] read-only:text-neutral-600 focus:border-[#080808]"
                  placeholder="name@truvo.agency"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-[13px] text-neutral-600">Password</label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setMode("reset")}
                      className="text-[12px] text-neutral-500 hover:text-[#080808]"
                    >
                      Forgot password
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors focus:border-[#080808]"
                  placeholder="Minimum 8 characters"
                />
              </div>

              <button
                type="submit"
                disabled={loading || (mode === "signup" && Boolean(invite && !invite.valid))}
                className="apple-press flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-brand px-4 text-[14px] font-medium text-[#080808] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-brand-hover disabled:opacity-50"
              >
                {loading
                  ? mode === "login"
                    ? "Signing in"
                    : "Creating account"
                  : mode === "login"
                  ? "Sign in"
                  : invite?.valid
                  ? "Accept invite & create account"
                  : "Create account"}
                <ArrowRight size={16} strokeWidth={1.5} />
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
