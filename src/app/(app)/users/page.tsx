import { format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import { getWorkspaceContext, requireInternalAccess } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { Card, StatusPill } from "@/components/ui";
import { InviteMemberForm } from "@/components/invite-member-form";
import {
  UserManagementTable,
  type DeletedUserAuditRow,
  type ManagedUserRow,
} from "@/modules/users/components/UserManagementTable";

export default async function UsersPage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  requirePermission(ctx, "users.manage");

  const supabase = await createClient();
  const isAdmin = ["owner", "admin"].includes(ctx.role);

  const [membersRes, invitesRes, clientsRes, deletedAuditRes, tasksRes, departmentsRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("id, user_id, role, department_id, created_at, profiles(full_name, avatar_url, job_title)")
      .eq("organization_id", ctx.organizationId)
      .order("created_at", { ascending: true })
      .limit(200),
    supabase
      .from("workspace_invites")
      .select("id, email, role, expires_at, accepted_at, status, created_at")
      .eq("organization_id", ctx.organizationId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("clients")
      .select("id, name")
      .eq("organization_id", ctx.organizationId)
      .limit(100),
    isAdmin
      ? supabase
          .from("activity_logs")
          .select("id, entity_id, metadata, created_at")
          .eq("organization_id", ctx.organizationId)
          .eq("action", "user.deleted")
          .order("created_at", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
    supabase
      .from("tasks")
      .select("assignee_id")
      .eq("organization_id", ctx.organizationId)
      .not("assignee_id", "is", null)
      .limit(1000),
    supabase.from("departments").select("id,name").eq("organization_id", ctx.organizationId),
  ]);

  const taskCountByUser = new Map<string, number>();
  for (const t of (tasksRes.data ?? []) as Array<{ assignee_id: string | null }>) {
    if (t.assignee_id) {
      taskCountByUser.set(t.assignee_id, (taskCountByUser.get(t.assignee_id) ?? 0) + 1);
    }
  }

  type MemberJoin = {
    id: string;
    user_id: string;
    role: string;
    department_id: string | null;
    created_at: string;
    profiles: { full_name: string | null; avatar_url: string | null; job_title: string | null } | null;
  };
  const rawMembers = (membersRes.data ?? []) as unknown as MemberJoin[];

  // Resolve real user emails on the server using Admin API (never exposing service key to client)
  const emailByUserId = new Map<string, string>();
  if (isAdmin && rawMembers.length > 0) {
    try {
      const admin = createAdminClient();
      const { data: authList } = await admin.auth.admin.listUsers({ perPage: 200 });
      for (const u of authList?.users ?? []) {
        if (u.id && u.email) emailByUserId.set(u.id, u.email);
      }
    } catch {
      // Fallback safely if admin key unavailable
    }
  }

  const members: ManagedUserRow[] = rawMembers.map((m) => ({
    membershipId: m.id,
    userId: m.user_id,
    fullName: m.profiles?.full_name ?? "Workspace User",
    avatarUrl: m.profiles?.avatar_url ?? null,
    email:
      emailByUserId.get(m.user_id) ??
      (m.user_id === ctx.user.id ? ctx.user.email ?? "owner@truvo.agency" : "member@truvo.agency"),
    jobTitle: m.profiles?.job_title ?? null,
    departmentName: departmentsRes.data?.find((d) => d.id === m.department_id)?.name ?? null,
    role: m.role,
    joinedLabel: format(new Date(m.created_at), "dd MMM yyyy"),
    assignedTaskCount: taskCountByUser.get(m.user_id) ?? 0,
  }));

  const deletedUsers: DeletedUserAuditRow[] = (
    (deletedAuditRes.data ?? []) as unknown as Array<{
      id: string;
      entity_id: string | null;
      metadata: Record<string, unknown> | null;
      created_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    userId: row.entity_id ?? "",
    email: String(row.metadata?.deleted_email ?? "Deleted user"),
    role: String(row.metadata?.deleted_role ?? "member"),
    deletedAt: row.created_at,
    reason: typeof row.metadata?.reason === "string" ? row.metadata.reason : null,
  }));

  return (
    <div className="space-y-6">
      <PageHeading
        title="User Management"
        description="Manage workspace members, client portal invitations, assigned access roles, and permanent user removal."
      />

      {isAdmin && (
        <InviteMemberForm clients={(clientsRes.data ?? []) as { id: string; name: string }[]} />
      )}

      <UserManagementTable
        initialMembers={members}
        initialDeletedUsers={deletedUsers}
        actorId={ctx.user.id}
        actorRole={ctx.role}
        organizationName={ctx.organizationName}
      />

      {isAdmin && (
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
            Invitations ({(invitesRes.data ?? []).length})
          </div>
          <div className="divide-y divide-line">
            {(invitesRes.data ?? []).length === 0 ? (
              <div className="p-6 text-xs text-muted">No pending or past invitations.</div>
            ) : (
              (invitesRes.data ?? []).map((inv) => (
                <div key={inv.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                  <div>
                    <div className="font-bold text-ink">{inv.email}</div>
                    <div className="text-muted">
                      Role: {inv.role.replaceAll("_", " ")} · Expires{" "}
                      {format(new Date(inv.expires_at), "dd MMM yyyy")}
                    </div>
                  </div>
                  <StatusPill
                    value={
                      inv.accepted_at
                        ? "completed"
                        : inv.status === "revoked"
                        ? "cancelled"
                        : "pending_internal"
                    }
                  />
                </div>
              ))
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
