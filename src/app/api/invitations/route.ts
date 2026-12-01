import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";
import {
  ALLOWED_INVITE_ROLES,
  canAssignInviteRole,
  checkInvitationRateLimit,
  computeInvitationStatus,
  generateInvitationToken,
  hashInvitationToken,
} from "@/modules/auth/services/invitation-token";

const createInviteSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(320),
  fullName: z.string().trim().min(1, "Full name is required").max(160),
  role: z.enum(ALLOWED_INVITE_ROLES),
  departmentId: z.string().uuid().optional().nullable(),
  clientId: z.string().uuid().optional().nullable(),
  projectIds: z.array(z.string().uuid()).max(25).optional().default([]),
  personalMessage: z.string().trim().max(500).optional().nullable(),
  expirationHours: z.coerce.number().int().min(1).max(168).default(72),
});

async function getAuthorizedActor() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: membership } = await supabase
    .from("memberships")
    .select("organization_id, role, organizations(id, name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership?.organization_id) return null;
  return {
    userId: user.id,
    organizationId: membership.organization_id as string,
    role: (membership.role as string) ?? "member",
  };
}

export async function GET(request: Request) {
  const actor = await getAuthorizedActor();
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!["owner", "admin"].includes(actor.role)) {
    return NextResponse.json({ error: "Only workspace owners and admins can view invitations." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const statusFilter = (searchParams.get("status") ?? "").trim().toLowerCase();
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("workspace_invites")
    .select(
      "id, email, full_name, role, department_id, client_id, project_ids, personal_message, status, created_by, expires_at, accepted_at, revoked_at, created_at, updated_at"
    )
    .eq("organization_id", actor.organizationId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: "Failed to load invitations." }, { status: 500 });
  }

  const inviterIds = Array.from(
    new Set((data ?? []).map((row) => row.created_by).filter(Boolean) as string[])
  );
  const inviterMap = new Map<string, string>();
  if (inviterIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, full_name")
      .in("id", inviterIds);
    for (const p of profiles ?? []) {
      inviterMap.set(p.id as string, (p.full_name as string) || "Workspace Owner");
    }
  }

  let items = (data ?? []).map((row) => {
    const computedStatus = computeInvitationStatus(row);
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name ?? null,
      role: row.role,
      departmentId: row.department_id ?? null,
      clientId: row.client_id ?? null,
      projectIds: Array.isArray(row.project_ids) ? row.project_ids : [],
      personalMessage: row.personal_message ?? null,
      status: computedStatus,
      invitedByName: row.created_by ? inviterMap.get(row.created_by) ?? "Workspace Owner" : "Workspace Owner",
      expiresAt: row.expires_at,
      acceptedAt: row.accepted_at,
      revokedAt: row.revoked_at,
      createdAt: row.created_at,
    };
  });

  if (statusFilter && statusFilter !== "all") {
    items = items.filter((item) => item.status === statusFilter);
  }
  if (query) {
    items = items.filter(
      (item) =>
        item.email.toLowerCase().includes(query) ||
        (item.fullName ?? "").toLowerCase().includes(query) ||
        item.role.toLowerCase().includes(query)
    );
  }

  return NextResponse.json({ invitations: items, actorRole: actor.role });
}

export async function POST(request: Request) {
  const actor = await getAuthorizedActor();
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!["owner", "admin"].includes(actor.role)) {
    return NextResponse.json(
      { error: "Only the workspace Owner or Admin can create invitations." },
      { status: 403 }
    );
  }

  const limit = checkInvitationRateLimit(`create:${actor.userId}`, 30, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many invitation requests. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid invitation payload." },
      { status: 400 }
    );
  }

  if (!canAssignInviteRole(actor.role, parsed.data.role)) {
    return NextResponse.json(
      { error: "Only a workspace Owner can grant Owner privileges." },
      { status: 403 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const admin = createAdminClient();

  // Check for existing active pending invitation for this email in this organization
  const { data: existingInvites } = await admin
    .from("workspace_invites")
    .select("id, status, expires_at, accepted_at, revoked_at")
    .eq("organization_id", actor.organizationId)
    .ilike("email", email)
    .eq("status", "pending");

  const hasActivePending = (existingInvites ?? []).some(
    (row) => computeInvitationStatus(row) === "pending"
  );
  if (hasActivePending) {
    return NextResponse.json(
      {
        error:
          "A pending invitation already exists for this email. Regenerate or revoke the existing invitation instead.",
      },
      { status: 409 }
    );
  }

  // Check if user already belongs to this organization using auth.users email mapping
  const [{ data: existingMembers }, { data: authList }] = await Promise.all([
    admin
      .from("memberships")
      .select("user_id")
      .eq("organization_id", actor.organizationId),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);

  const memberUserIds = new Set((existingMembers ?? []).map((m) => m.user_id as string));
  const alreadyMember = (authList?.users ?? []).some(
    (u) => memberUserIds.has(u.id) && u.email?.trim().toLowerCase() === email
  );
  if (alreadyMember) {
    return NextResponse.json(
      { error: "This user is already a member of your workspace." },
      { status: 409 }
    );
  }

  const rawToken = generateInvitationToken();
  const tokenHash = hashInvitationToken(rawToken);
  const expiresAt = new Date(
    Date.now() + parsed.data.expirationHours * 60 * 60 * 1000
  ).toISOString();

  const { data: inserted, error: insertError } = await admin
    .from("workspace_invites")
    .insert({
      organization_id: actor.organizationId,
      email,
      full_name: parsed.data.fullName,
      role: parsed.data.role,
      department_id: parsed.data.departmentId ?? null,
      client_id: parsed.data.clientId ?? null,
      project_ids: parsed.data.projectIds,
      personal_message: parsed.data.personalMessage ?? null,
      token_hash: tokenHash,
      status: "pending",
      created_by: actor.userId,
      expires_at: expiresAt,
    })
    .select("id, email, full_name, role, status, expires_at, created_at")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: "Could not create invitation. Please verify the selected role and try again." },
      { status: 500 }
    );
  }

  // Record audit trail without ever storing or logging the raw token
  await admin.from("activity_logs").insert({
    organization_id: actor.organizationId,
    actor_id: actor.userId,
    action: "invitation.created",
    entity_type: "workspace_invite",
    entity_id: inserted.id,
    metadata: { email, role: parsed.data.role, expires_at: expiresAt },
  });

  const configuredBase = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
  const requestOrigin = new URL(request.url).origin;
  const baseUrl = configuredBase || requestOrigin;
  const inviteUrl = `${baseUrl}/invite/${rawToken}`;

  return NextResponse.json(
    {
      invitation: {
        id: inserted.id,
        email: inserted.email,
        fullName: inserted.full_name,
        role: inserted.role,
        status: "pending",
        expiresAt: inserted.expires_at,
        createdAt: inserted.created_at,
      },
      inviteUrl,
    },
    { status: 201 }
  );
}
