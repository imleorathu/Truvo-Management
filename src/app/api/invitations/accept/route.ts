import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";
import {
  checkInvitationRateLimit,
  computeInvitationStatus,
  hashInvitationToken,
} from "@/modules/auth/services/invitation-token";

const acceptSchema = z.object({
  token: z.string().trim().min(24).max(256),
  fullName: z.string().trim().min(1).max(160).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128).optional(),
});

/**
 * POST /api/invitations/accept
 * Atomically consumes a single-use invitation token, creates/attaches the user account
 * WITHOUT mandatory email verification, assigns server-controlled role & org membership,
 * and establishes an authenticated session.
 */
export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = checkInvitationRateLimit(`accept:${ip}`, 15, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many acceptance attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid acceptance payload." },
      { status: 400 }
    );
  }

  const tokenHash = hashInvitationToken(parsed.data.token);
  const admin = createAdminClient();
  const supabase = await createClient();

  // 1. Lookup invitation before consuming
  const { data: invite } = await admin
    .from("workspace_invites")
    .select(
      "id, organization_id, email, full_name, role, department_id, client_id, project_ids, status, expires_at, accepted_at, revoked_at"
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (!invite) {
    return NextResponse.json({ error: "Invalid invitation link." }, { status: 404 });
  }

  const currentStatus = computeInvitationStatus(invite);
  if (currentStatus !== "pending") {
    const messages: Record<string, string> = {
      accepted: "This invitation has already been accepted.",
      revoked: "This invitation has been revoked by the workspace owner.",
      expired: "This invitation has expired. Request a replacement link from the workspace owner.",
    };
    return NextResponse.json(
      { error: messages[currentStatus] ?? "Invitation is no longer valid." },
      { status: 410 }
    );
  }

  const invitedEmail = (invite.email as string).toLowerCase();

  // 2. Check whether this email already has an account
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id, email, full_name")
    .ilike("email", invitedEmail)
    .limit(1)
    .maybeSingle();

  let userId: string;
  const effectiveName =
    parsed.data.fullName?.trim() ||
    (invite.full_name as string | null)?.trim() ||
    invitedEmail.split("@")[0];

  if (existingProfile?.id) {
    // Existing account: MUST prove ownership via active session matching invitedEmail OR valid password
    const {
      data: { user: activeUser },
    } = await supabase.auth.getUser();

    if (activeUser && activeUser.email?.toLowerCase() === invitedEmail) {
      userId = activeUser.id;
    } else if (parsed.data.password) {
      const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
        email: invitedEmail,
        password: parsed.data.password,
      });
      if (signInErr || !signInData.user) {
        return NextResponse.json(
          { error: "Existing account password is incorrect. Sign in with your existing password to accept this invitation." },
          { status: 401 }
        );
      }
      userId = signInData.user.id;
    } else {
      return NextResponse.json(
        { error: "An account already exists for this email. Enter your existing password to attach this workspace." },
        { status: 401 }
      );
    }
  } else {
    // New user: password is required
    if (!parsed.data.password) {
      return NextResponse.json(
        { error: "Choose a password (minimum 8 characters) to create your account." },
        { status: 400 }
      );
    }

    // 3. Atomically claim the invitation BEFORE creating the auth user to prevent double acceptance
    const nowIso = new Date().toISOString();
    const { data: claimed, error: claimErr } = await admin
      .from("workspace_invites")
      .update({ status: "accepted", accepted_at: nowIso, updated_at: nowIso })
      .eq("id", invite.id)
      .eq("status", "pending")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", nowIso)
      .select("id")
      .maybeSingle();

    if (claimErr || !claimed) {
      return NextResponse.json(
        { error: "This invitation was already claimed or has expired." },
        { status: 409 }
      );
    }

    // Create immediately confirmed user via server-side Admin API (NO email verification OTP)
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: invitedEmail,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: effectiveName,
        invited_via_owner_link: true,
      },
    });

    if (createErr || !created.user) {
      // Roll back the claim if account creation failed
      await admin
        .from("workspace_invites")
        .update({ status: "pending", accepted_at: null, updated_at: new Date().toISOString() })
        .eq("id", invite.id);
      return NextResponse.json(
        { error: createErr?.message ?? "Could not create user account." },
        { status: 400 }
      );
    }

    userId = created.user.id;

    // Ensure profile exists with full_name
    await admin.from("profiles").upsert(
      {
        id: userId,
        email: invitedEmail,
        full_name: effectiveName,
      },
      { onConflict: "id" }
    );

    // Establish authenticated browser session immediately
    const { error: loginErr } = await supabase.auth.signInWithPassword({
      email: invitedEmail,
      password: parsed.data.password,
    });
    if (loginErr) {
      return NextResponse.json(
        { error: "Account created, but automatic sign-in failed. Please sign in on the login page." },
        { status: 500 }
      );
    }
  }

  // For existing users, atomically mark invitation accepted now
  if (existingProfile?.id) {
    const nowIso = new Date().toISOString();
    const { data: claimed } = await admin
      .from("workspace_invites")
      .update({ status: "accepted", accepted_at: nowIso, updated_at: nowIso })
      .eq("id", invite.id)
      .eq("status", "pending")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", nowIso)
      .select("id")
      .maybeSingle();

    if (!claimed) {
      return NextResponse.json(
        { error: "This invitation was already claimed or has expired." },
        { status: 409 }
      );
    }
  }

  // 4. Attach server-controlled organization membership (never overwrite existing higher/equal membership)
  const { data: existingMembership } = await admin
    .from("memberships")
    .select("id")
    .eq("organization_id", invite.organization_id)
    .eq("user_id", userId)
    .maybeSingle();

  if (!existingMembership) {
    await admin.from("memberships").insert({
      organization_id: invite.organization_id,
      user_id: userId,
      role: invite.role,
      department_id: invite.department_id ?? null,
    });
  }

  // 5. Attach client portal association if Client invite
  if (invite.client_id) {
    await admin
      .from("client_users")
      .upsert(
        {
          organization_id: invite.organization_id,
          client_id: invite.client_id,
          user_id: userId,
        },
        { onConflict: "client_id,user_id" }
      );
  }

  // 6. Attach assigned projects if specified
  const projectIds = Array.isArray(invite.project_ids) ? (invite.project_ids as string[]) : [];
  if (projectIds.length > 0) {
    await admin.from("project_members").upsert(
      projectIds.map((projectId) => ({
        organization_id: invite.organization_id,
        project_id: projectId,
        user_id: userId,
        project_role: invite.role === "client" ? "client" : "contributor",
      })),
      { onConflict: "project_id,user_id" }
    );
  }

  // 7. Record audit log
  await admin.from("activity_logs").insert({
    organization_id: invite.organization_id,
    actor_id: userId,
    action: "invitation.accepted",
    entity_type: "workspace_invite",
    entity_id: invite.id,
    metadata: { email: invitedEmail, role: invite.role },
  });

  const redirectTo = invite.role === "client" ? "/portal" : "/dashboard";
  return NextResponse.json({
    ok: true,
    role: invite.role,
    redirectTo,
  });
}
