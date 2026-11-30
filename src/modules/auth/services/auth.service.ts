import { createClient } from "@/services/supabase/client";
import type {
  LoginCredentials,
  PasswordResetPayload,
  SignUpPayload,
} from "../types/auth.types";

export async function signInWithEmail({ email, password }: LoginCredentials) {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function signUpWithEmail(payload: SignUpPayload) {
  const supabase = createClient();
  const cleanedToken = payload.inviteToken?.trim() || "";
  const metadata: Record<string, string> = {
    full_name: payload.fullName.trim(),
    organization_name: payload.organizationName.trim(),
  };
  if (cleanedToken) {
    metadata.invite_token = cleanedToken;
  }

  const { data, error } = await supabase.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      data: metadata,
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });
  if (error) {
    if (error.message.toLowerCase().includes("database error saving new user")) {
      throw new Error(
        "Account creation failed because of a database error. Please contact your workspace administrator."
      );
    }
    throw new Error(error.message);
  }
  return data;
}

export async function sendPasswordReset({ email }: PasswordResetPayload) {
  const supabase = createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    {
      redirectTo: `${window.location.origin}/auth/callback?next=/profile`,
    }
  );
  if (error) throw new Error(error.message);
}

export async function signOutClient() {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}
