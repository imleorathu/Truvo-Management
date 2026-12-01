import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";
import {
  canAssignInviteRole,
  generateInvitationToken,
  hashInvitationToken,
  type InviteRole,
} from "@/modules/auth/services/invitation-token";

const patchSchema = z.object({
  action: z.enum(["revoke", "regenerate"]),
  expirationHours: z.coerce.number().int().min(1).max(168).optional().default(72),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data: membership } = await supabase
    .from("memberships")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership?.organization_id || !["owner", "admin"].includes(membership.role as string)) {
    return NextResponse.json({ error: "Insufficient permissions." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("workspace_invites")
    .select("id, organization_id, email, role, status, accepted_at")
    .eq("id", id)
    .eq("organization_id", membership.organization_id)
    .maybeSingle();

  if (!invite) {
    return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
  }
  if (invite.accepted_at || invite.status === "accepted") {
    return NextResponse.json({ error: "Accepted invitations cannot be modified." }, { status: 409 });
  }
  if (!canAssignInviteRole(membership.role as string, invite.role as InviteRole)) {
    return NextResponse.json(
      { error: "Only a workspace Owner can manage Owner invitations." },
      { status: 403 }
    );
  }

  if (parsed.data.action === "revoke") {
    const nowIso = new Date().toISOString();
    const { error } = await admin
      .from("workspace_invites")
      .update({ status: "revoked", revoked_at: nowIso, updated_at: nowIso })
      .eq("id", id)
      .eq("organization_id", membership.organization_id)
      .is("accepted_at", null);

    if (error) {
      return NextResponse.json({ error: "Could not revoke invitation." }, { status: 500 });
    }

    await admin.from("activity_logs").insert({
      organization_id: membership.organization_id,
      actor_id: user.id,
      action: "invitation.revoked",
      entity_type: "workspace_invite",
      entity_id: id,
      metadata: { email: invite.email },
    });

    return NextResponse.json({ ok: true, status: "revoked" });
  }

  // Regenerate replacement token (invalidates the previous token hash immediately)
  const rawToken = generateInvitationToken();
  const tokenHash = hashInvitationToken(rawToken);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(
    Date.now() + parsed.data.expirationHours * 60 * 60 * 1000
  ).toISOString();

  const { error } = await admin
    .from("workspace_invites")
    .update({
      token_hash: tokenHash,
      status: "pending",
      revoked_at: null,
      expires_at: expiresAt,
      updated_at: nowIso,
    })
    .eq("id", id)
    .eq("organization_id", membership.organization_id)
    .is("accepted_at", null);

  if (error) {
    return NextResponse.json({ error: "Could not regenerate invitation." }, { status: 500 });
  }

  await admin.from("activity_logs").insert({
    organization_id: membership.organization_id,
    actor_id: user.id,
    action: "invitation.regenerated",
    entity_type: "workspace_invite",
    entity_id: id,
    metadata: { email: invite.email, expires_at: expiresAt },
  });

  const configuredBase = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
  const requestOrigin = new URL(request.url).origin;
  const inviteUrl = `${configuredBase || requestOrigin}/invite/${rawToken}`;

  return NextResponse.json({ ok: true, status: "pending", expiresAt, inviteUrl });
}
