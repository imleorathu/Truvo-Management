"use client";

import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { TruvoLogo } from "@/components/brand/truvo-logo";
import { Button } from "@/components/ui";
import { useAuth } from "../hooks/useAuth";
import { PasswordResetForm } from "./PasswordResetForm";

const PREVIEW_ROWS = [
  { client: "Ceylon Roasters", deliverable: "Q4 Launch Reels (v2)", status: "Client review", due: "14 Dec", active: true },
  { client: "Kandy Textile Co.", deliverable: "Brand Identity System", status: "Approved", due: "18 Dec", active: false },
  { client: "Harbour Hotels", deliverable: "Paid Media Retainer", status: "In progress", due: "22 Dec", active: false },
];

export function LoginForm() {
  const { mode, setMode, loading, notice, login, resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "login") {
      await login(email, password);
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

          <div className="mb-6">
            <h2 className="type-title text-[24px] font-medium text-[#080808]">
              {mode === "login" ? "Sign in to TRUVO" : "Reset password"}
            </h2>
            <p className="mt-1 text-[13px] text-neutral-500">
              {mode === "login"
                ? "Enter your email and password to open the workspace"
                : "Enter your account email to receive a reset link"}
            </p>
          </div>

          {notice ? (
            <div className="mb-5 rounded-[8px] border border-brand/30 bg-brand/5 p-3 text-[13px] leading-5 text-[#080808]">
              {notice}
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
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-[13px] text-neutral-600">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  disabled={loading}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors focus:border-[#080808] focus-visible:ring-2 focus-visible:ring-[#080808]/20 disabled:opacity-60"
                  placeholder="name@truvo.agency"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-[13px] text-neutral-600">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setMode("reset")}
                    className="text-[12px] text-neutral-500 hover:text-[#080808]"
                  >
                    Forgot password
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="current-password"
                  disabled={loading}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors focus:border-[#080808] focus-visible:ring-2 focus-visible:ring-[#080808]/20 disabled:opacity-60"
                  placeholder="Minimum 8 characters"
                />
              </div>

              <Button
                type="submit"
                size="lg"
                loading={loading}
                loadingText="Signing in..."
                className="w-full"
              >
                Sign in
                <ArrowRight size={16} strokeWidth={1.5} />
              </Button>

              <div className="flex items-start gap-2 rounded-[8px] bg-[#F4F4F2] p-3 text-[12px] leading-5 text-neutral-600">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#FA3002]" />
                <span>
                  New accounts are <strong>invite-only</strong>. Ask your workspace Owner for a single-use invitation link.
                </span>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
