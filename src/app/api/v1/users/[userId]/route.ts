import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";
import { evaluateDeleteUserPermission } from "@/modules/users/delete-user-rules";

const deleteBodySchema = z
  .object({
    confirmEmail: z.string().trim().email().optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .optional();

export async function DELETE(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const { userId: targetUserId } = await context.params;
  if (!targetUserId || targetUserId.length < 10) {
    return NextResponse.json({ error: "Invalid user identifier." }, { status: 400 });
  }

  // 1. Authenticate caller via server-side Supabase session (never trust client headers/roles)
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

  // 2. Verify caller's authoritative organization membership & role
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

  // 3. Load target membership strictly scoped to caller's organization + count active Owners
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

  // 4. Enforce authoritative RBAC & safety matrix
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

  // 5. Verify typed email confirmation matches target account email if provided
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

  // 6. Remove active organization membership & client portal link (preserving all historical records!)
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

  await admin
    .from("client_users")
    .delete()
    .eq("organization_id", orgId)
    .eq("user_id", targetUserId);

  // 7. Revoke any pending invitations for this email in the organization
  if (targetEmail) {
    await admin
      .from("workspace_invites")
      .update({ status: "revoked", revoked_at: nowIso, updated_at: nowIso })
      .eq("organization_id", orgId)
      .ilike("email", targetEmail)
      .eq("status", "pending");
  }

  // 8. Check if user still belongs to any other organization
  const { count: remainingOrgCount } = await admin
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("user_id", targetUserId);

  if ((remainingOrgCount ?? 0) === 0) {
    // Soft-delete profile while keeping all FK-linked projects, tasks, attendance, and work logs intact
    await admin
      .from("profiles")
      .update({
        deleted_at: nowIso,
        deleted_by: actorUser.id,
        deletion_reason: reason,
        deleted_email: targetEmail,
        availability_status: "inactive",
        updated_at: nowIso,
      })
      .eq("id", targetUserId);

    // Revoke active Supabase sessions & block future login
    await admin.auth.admin.updateUserById(targetUserId, {
      ban_duration: "876000h",
    });
  }

  // Attempt global session sign-out so existing refresh tokens/sessions are immediately invalidated
  try {
    await admin.auth.admin.signOut(targetUserId, "global");
  } catch {
    // Non-fatal if user had no active refresh token; ban + membership removal already blocks all access
  }

  // 9. Record immutable audit log (zero passwords/tokens/secrets)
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
      reason,
      result: "success",
      deleted_at: nowIso,
    },
  });

  // 10. Revalidate affected server caches
  revalidatePath("/users");
  revalidatePath("/team");
  revalidatePath("/settings");
  revalidatePath("/dashboard");

  return NextResponse.json({
    ok: true,
    deletedUserId: targetUserId,
    message: "User successfully deleted.",
  });
}
