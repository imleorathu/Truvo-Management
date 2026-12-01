"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loginSchema, passwordResetSchema } from "../schemas/auth.schema";
import type { AuthMode } from "../types/auth.types";

export function useAuth() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const setup = params.get("setup");
    const err = params.get("error");
    const token = params.get("token")?.trim();

    // Redirect legacy /login?token=... links cleanly to the dedicated /invite/[token] page
    if (token && token.length >= 20) {
      window.location.replace(`/invite/${encodeURIComponent(token)}`);
      return;
    }

    if (setup === "schema") {
      setNotice("Database tables are not initialized yet. Run the migrations before signing in.");
    } else if (setup === "workspace") {
      setNotice("No workspace membership was found for this account. Ask your workspace Owner for an invitation link.");
    } else if (err) {
      setNotice("Authentication callback could not complete. Please sign in again.");
    }
  }, []);

  async function login(email: string, password: string) {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid credentials.");
      return;
    }
    setLoading(true);
    try {
      const { signInWithEmail } = await import("../services/auth.service");
      await signInWithEmail(parsed.data);
      toast.success("Signed in — opening workspace...");
      window.location.assign("/dashboard");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Authentication failed.");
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
      const { sendPasswordReset } = await import("../services/auth.service");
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
    login,
    resetPassword,
  };
}
