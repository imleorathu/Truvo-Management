import { NextResponse } from "next/server";
import { createAdminClient } from "@/services/supabase/admin";
import {
  checkInvitationRateLimit,
  computeInvitationStatus,
  hashInvitationToken,
} from "@/modules/auth/services/invitation-token";

/**
 * GET /api/invitations/verify?token=...
 * Validates an invitation token WITHOUT consuming it (safe against email scanners/previews).
 */
export async function GET(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = checkInvitationRateLimit(`verify:${ip}`, 40, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { valid: false, status: "rate_limited", error: "Too many verification attempts." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawToken = (searchParams.get("token") ?? "").trim();

  if (rawToken.length < 24 || rawToken.length > 256) {
    return NextResponse.json({ valid: false, status: "invalid" }, { status: 200 });
  }

  const tokenHash = hashInvitationToken(rawToken);
  const admin = createAdminClient();

  const { data: invite, error } = await admin
    .from("workspace_invites")
    .select(
      "id, email, full_name, role, personal_message, status, expires_at, accepted_at, revoked_at, organization_id, organizations(name)"
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !invite) {
    return NextResponse.json({ valid: false, status: "invalid" }, { status: 200 });
  }

  const status = computeInvitationStatus(invite);
  const orgName =
    (invite.organizations as unknown as { name?: string } | null)?.name ?? "TRUVO Workspace";

  // Check whether an account with this email already exists (without leaking sensitive user fields)
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .ilike("email", invite.email)
    .limit(1)
    .maybeSingle();

  return NextResponse.json(
    {
      valid: status === "pending",
      status,
      email: invite.email,
      fullName: invite.full_name ?? null,
      role: invite.role,
      organizationName: orgName,
      personalMessage: invite.personal_message ?? null,
      expiresAt: invite.expires_at,
      existingAccount: Boolean(existingProfile?.id),
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
