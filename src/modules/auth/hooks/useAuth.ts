"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loginSchema, passwordResetSchema, signUpSchema } from "../schemas/auth.schema";
import { sendPasswordReset, signInWithEmail, signUpWithEmail } from "../services/auth.service";
import type { AuthMode } from "../types/auth.types";

export type InvitePreview = {
  token: string;
  valid: boolean;
  email: string | null;
  role: string | null;
  organizationName: string | null;
  expired: boolean;
  accepted: boolean;
};

export function useAuth() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [invite, setInvite] = useState<InvitePreview | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const setup = params.get("setup");
    const err = params.get("error");
    const token = params.get("token")?.trim();

    if (setup === "schema") {
      setNotice("Database tables are not initialized yet. Run the Supabase migrations before signing in.");
    } else if (setup === "workspace") {
      setNotice("No workspace membership was found for this account.");
    } else if (err) {
      setNotice("Authentication callback could not complete. Please sign in again.");
    }

    if (token) {
      setMode("signup");
      fetch(`/api/auth/invite?token=${encodeURIComponent(token)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          const nextInvite: InvitePreview = {
            token,
            valid: Boolean(data.valid),
            email: data.email ?? null,
            role: data.role ?? null,
            organizationName: data.organizationName ?? null,
            expired: Boolean(data.expired),
            accepted: Boolean(data.accepted),
          };
          setInvite(nextInvite);
          if (!nextInvite.valid) {
            if (nextInvite.accepted) {
              setNotice("This invitation link has already been used. Sign in below or request a new invite.");
              setMode("login");
            } else if (nextInvite.expired) {
              setNotice("This invitation link has expired. Ask your workspace admin for a new link.");
            } else {
              setNotice("This invitation link is invalid. Check the full URL or request a new invite.");
            }
          }
        })
        .catch(() => {
          // Non-fatal fallback
        });
    }
  }, []);

  function clearInvite() {
    setInvite(null);
    setNotice(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState({}, "", url.toString());
  }

  async function login(email: string, password: string) {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid credentials.");
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(parsed.data);
      window.location.assign("/dashboard");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function signUp(fullName: string, organizationName: string, email: string, password: string) {
    const effectiveOrg =
      invite?.valid && invite.organizationName ? invite.organizationName : organizationName;
    const effectiveEmail =
      invite?.valid && invite.email ? invite.email : email;

    if (invite && !invite.valid) {
      toast.error("This invitation link is invalid or expired. Clear it or request a new link.");
      return;
    }

    const parsed = signUpSchema.safeParse({
      fullName,
      organizationName: effectiveOrg || "TRUVO",
      email: effectiveEmail,
      password,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please review your registration details.");
      return;
    }
    setLoading(true);
    try {
      const inviteToken = invite?.valid ? invite.token : null;
      const data = await signUpWithEmail({ ...parsed.data, inviteToken });
      if (data.session) {
        window.location.assign("/dashboard");
      } else {
        toast.success("Account created. Check your inbox to confirm your email.");
        setMode("login");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword(email: string) {
    const parsed = passwordResetSchema.safeParse({ email });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(parsed.data);
      toast.success("Password reset email sent.");
      setMode("login");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setLoading(false);
    }
  }

  return {
    mode,
    setMode,
    loading,
    notice,
    invite,
    clearInvite,
    login,
    signUp,
    resetPassword,
  };
}
