import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";
import { evaluateDeleteUserPermission } from "@/modules/users/delete-user-rules";

const VALID_ROLES = [
  "owner",
  "admin",
  "project_manager",
  "department_manager",
  "account_manager",
  "finance_manager",
  "member",
  "freelancer",
  "client",
] as const;

const patchRoleSchema = z.object({
  role: z.enum(VALID_ROLES),
});

const deleteBodySchema = z
  .object({
    confirmEmail: z.string().trim().email().optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .optional();

/**
 * PATCH /api/v1/users/:userId
 * Structured JSON role update endpoint (replaces throwing Server Action that caused /users HTTP 500).
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const { userId: targetUserId } = await context.params;
  const supabase = await createClient();
  const {
    data: { user: actorUser },
  } = await supabase.auth.getUser();

  if (!actorUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid workspace role." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: actorMembership } = await admin
    .from("memberships")
    .select("organization_id, role")
    .eq("user_id", actorUser.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!actorMembership?.organization_id || !["owner", "admin"].includes(actorMembership.role as string)) {
    return NextResponse.json({ error: "Only workspace Owners and Admins can update roles." }, { status: 403 });
  }

  const orgId = actorMembership.organization_id as string;
  const actorRole = actorMembership.role as string;
  const nextRole = parsed.data.role;

  if (nextRole === "owner" && actorRole !== "owner") {
    return NextResponse.json(
      { error: "Only a workspace Owner can assign the Owner role." },
      { status: 403 }
    );
  }

  const { data: target } = await admin
    .from("memberships")
    .select("id, role")
    .eq("organization_id", orgId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (!target) {
    return NextResponse.json({ error: "User membership not found in your organization." }, { status: 404 });
  }

  if (target.role === "owner" && actorRole !== "owner") {
    return NextResponse.json(
      { error: "Only a workspace Owner can modify another Owner's role." },
      { status: 403 }
    );
  }

  if (target.role === "owner" && nextRole !== "owner") {
    const { count } = await admin
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("role", "owner");
    if ((count ?? 0) <= 1) {
      return NextResponse.json(
        { error: "Cannot demote the only workspace Owner." },
        { status: 409 }
      );
    }
  }

  const { error: updateErr } = await admin
    .from("memberships")
    .update({ role: nextRole })
    .eq("id", target.id)
    .eq("organization_id", orgId);

  if (updateErr) {
    return NextResponse.json({ error: "Failed to update role." }, { status: 500 });
  }

  await admin.from("activity_logs").insert({
    organization_id: orgId,
    actor_id: actorUser.id,
    action: "member.role_updated",
    entity_type: "memberships",
    entity_id: target.id,
    metadata: { target_user_id: targetUserId, previous_role: target.role, next_role: nextRole },
  });

  revalidatePath("/users");
  revalidatePath("/team");
  revalidatePath("/roles");

  return NextResponse.json({ ok: true, role: nextRole, message: "Role updated." });
}

/**
 * DELETE /api/v1/users/:userId
 * Permanent Admin/Owner user deletion with strict RBAC, session revocation,
 * preservation of shared team projects/tasks, and permanent removal from auth.users + profiles.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const { userId: targetUserId } = await context.params;
  if (!targetUserId || targetUserId.length < 10) {
    return NextResponse.json({ error: "Invalid user identifier." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user: actorUser },
  } = await supabase.auth.getUser();

  if (!actorUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rawBody = await request.json().catch(() => undefined);
  const parsedBody = deleteBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid deletion request payload." }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: actorMembership } = await admin
    .from("memberships")
    .select("organization_id, role")
    .eq("user_id", actorUser.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!actorMembership?.organization_id) {
    return NextResponse.json({ error: "Active workspace membership required." }, { status: 403 });
  }

  const orgId = actorMembership.organization_id as string;
  const actorRole = (actorMembership.role as string) ?? "member";

  const [targetMembershipRes, ownersCountRes, targetAuthRes] = await Promise.all([
    admin
      .from("memberships")
      .select("id, user_id, organization_id, role")
      .eq("organization_id", orgId)
      .eq("user_id", targetUserId)
      .maybeSingle(),
    admin
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("role", "owner"),
    admin.auth.admin.getUserById(targetUserId),
  ]);

  const targetMembership = targetMembershipRes.data;
  const activeOwnerCount = ownersCountRes.count ?? 0;

  const decision = evaluateDeleteUserPermission({
    actorId: actorUser.id,
    actorRole,
    targetId: targetUserId,
    targetRole: (targetMembership?.role as string) ?? "member",
    sameOrganization: Boolean(targetMembership),
    activeOwnerCount,
  });

  if (!decision.allowed) {
    return NextResponse.json(
      { error: decision.reason ?? "Forbidden.", code: decision.code },
      { status: decision.statusCode }
    );
  }

  const targetEmail = targetAuthRes.data?.user?.email?.toLowerCase() ?? null;

  if (
    parsedBody.data?.confirmEmail &&
    targetEmail &&
    parsedBody.data.confirmEmail.toLowerCase() !== targetEmail
  ) {
    return NextResponse.json(
      { error: "Confirmation email does not match the selected user." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const reason = parsedBody.data?.reason?.trim() || null;

  // 1. Preserve shared team projects & tasks by nulling user assignment/owner references
  await Promise.all([
    admin.from("tasks").update({ assignee_id: null }).eq("organization_id", orgId).eq("assignee_id", targetUserId),
    admin.from("tasks").update({ reviewer_id: null }).eq("organization_id", orgId).eq("reviewer_id", targetUserId),
    admin.from("projects").update({ manager_id: null }).eq("organization_id", orgId).eq("manager_id", targetUserId),
    admin.from("task_assignments").delete().eq("organization_id", orgId).eq("assigned_user_id", targetUserId),
    admin.from("project_members").delete().eq("organization_id", orgId).eq("user_id", targetUserId),
    admin.from("notifications").delete().eq("organization_id", orgId).eq("user_id", targetUserId),
    admin.from("client_users").delete().eq("organization_id", orgId).eq("user_id", targetUserId),
  ]);

  // 2. Remove active organization membership
  const { error: removeMemErr } = await admin
    .from("memberships")
    .delete()
    .eq("organization_id", orgId)
    .eq("user_id", targetUserId);

  if (removeMemErr) {
    return NextResponse.json(
      { error: "Database error removing workspace membership." },
      { status: 500 }
    );
  }

  // 3. Revoke pending invitations for this email in the organization
  if (targetEmail) {
    await admin
      .from("workspace_invites")
      .update({ status: "revoked", revoked_at: nowIso, updated_at: nowIso })
      .eq("organization_id", orgId)
      .ilike("email", targetEmail)
      .eq("status", "pending");
  }

  // 4. Revoke active sessions immediately
  try {
    await admin.auth.admin.signOut(targetUserId, "global");
  } catch {
    // Continue even if user has no active refresh token
  }

  // 5. Permanently delete auth account + profile if user belongs to no other organizations
  const { count: remainingOrgCount } = await admin
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("user_id", targetUserId);

  let permanentlyDeletedAuth = false;
  if ((remainingOrgCount ?? 0) === 0) {
    // Null remaining FK references before permanent auth.users deletion so shared records stay intact
    await Promise.all([
      admin.from("activity_logs").update({ actor_id: null }).eq("actor_id", targetUserId),
      admin.from("comments").update({ author_id: null }).eq("author_id", targetUserId),
      admin.from("workspace_invites").update({ created_by: null }).eq("created_by", targetUserId),
    ]);

    const { error: deleteAuthErr } = await admin.auth.admin.deleteUser(targetUserId);
    if (deleteAuthErr) {
      // Fallback: ban + soft-delete profile so user can never log in if external FK blocked hard delete
      await admin
        .from("profiles")
        .update({
          deleted_at: nowIso,
          deleted_by: actorUser.id,
          deletion_reason: reason,
          deleted_email: targetEmail,
          availability_status: "inactive",
        })
        .eq("id", targetUserId);
      await admin.auth.admin.updateUserById(targetUserId, { ban_duration: "876000h" });
    } else {
      permanentlyDeletedAuth = true;
    }
  }

  // 6. Write minimal immutable audit log (zero secrets/tokens)
  await admin.from("activity_logs").insert({
    organization_id: orgId,
    actor_id: actorUser.id,
    action: "user.deleted",
    entity_type: "user",
    entity_id: targetUserId,
    metadata: {
      deleted_user_id: targetUserId,
      deleted_email: targetEmail,
      deleted_role: targetMembership!.role,
      actor_id: actorUser.id,
      actor_role: actorRole,
      organization_id: orgId,
      permanent_auth_removal: permanentlyDeletedAuth,
      reason,
      result: "success",
      deleted_at: nowIso,
    },
  });

  revalidatePath("/users");
  revalidatePath("/team");
  revalidatePath("/settings");
  revalidatePath("/dashboard");

  return NextResponse.json({
    ok: true,
    deletedUserId: targetUserId,
    permanent: permanentlyDeletedAuth,
    message: "User successfully deleted.",
  });
}
