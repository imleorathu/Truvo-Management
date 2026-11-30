import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { PageHeading } from "@/components/page-heading";
import { Button, Card, StatusPill } from "@/components/ui";
import { InviteMemberForm } from "@/components/invite-member-form";
import { updateMemberRole } from "@/lib/actions";
import { format } from "date-fns";

const ROLES = [
  "owner",
  "admin",
  "project_manager",
  "department_manager",
  "account_manager",
  "finance_manager",
  "member",
  "freelancer",
  "client",
];

export default async function UsersPage() {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const isAdmin = ["owner", "admin"].includes(ctx.role);

  const [membersRes, invitesRes, clientsRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("id, user_id, role, created_at, profiles(full_name, job_title)")
      .eq("organization_id", ctx.organizationId)
      .order("created_at", { ascending: true }),
    supabase
      .from("workspace_invites")
      .select("id, email, role, expires_at, accepted_at, created_at")
      .eq("organization_id", ctx.organizationId)
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").eq("organization_id", ctx.organizationId),
  ]);

  type MemberJoin = {
    id: string;
    user_id: string;
    role: string;
    created_at: string;
    profiles: { full_name: string | null; job_title: string | null } | null;
  };
  const members = (membersRes.data ?? []) as unknown as MemberJoin[];

  async function changeRole(formData: FormData) {
    "use server";
    const membershipId = String(formData.get("membership_id") ?? "");
    const role = String(formData.get("role") ?? "");
    await updateMemberRole(membershipId, role);
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="User Management"
        description="Manage workspace members, client portal invitations, and assigned access roles."
      />

      {isAdmin && (
        <InviteMemberForm clients={(clientsRes.data ?? []) as { id: string; name: string }[]} />
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-line px-5 py-4 text-sm font-medium text-ink">
          Active Workspace Accounts ({members.length})
        </div>
        <div className="divide-y divide-line">
          {members.map((m) => (
            <div key={m.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-bold text-ink">
                  {m.profiles?.full_name ?? "Workspace User"}
                  {m.user_id === ctx.user.id && (
                    <span className="ml-2 rounded-full bg-brand/12 px-2 py-0.5 text-[10px] font-medium text-brand">You</span>
                  )}
                </div>
                <div className="text-xs text-muted">
                  {m.profiles?.job_title ?? "Member"} · Joined {format(new Date(m.created_at), "dd MMM yyyy")}
                </div>
              </div>
              {isAdmin && m.user_id !== ctx.user.id ? (
                <form action={changeRole} className="flex items-center gap-2">
                  <input type="hidden" name="membership_id" value={m.id} />
                  <select
                    name="role"
                    defaultValue={m.role}
                    className="rounded-xl border border-line bg-surface-muted px-3 py-1.5 text-xs font-bold capitalize text-ink"
                  >
                    {ROLES.filter((r) => r !== "owner" || ctx.role === "owner").map((r) => (
                      <option key={r} value={r}>{r.replaceAll("_", " ")}</option>
                    ))}
                  </select>
                  <Button size="sm" variant="outline" type="submit">Update</Button>
                </form>
              ) : (
                <StatusPill value={m.role} />
              )}
            </div>
          ))}
        </div>
      </Card>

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
                    <div className="text-muted">Role: {inv.role.replaceAll("_", " ")} · Expires {format(new Date(inv.expires_at), "dd MMM yyyy")}</div>
                  </div>
                  <StatusPill value={inv.accepted_at ? "completed" : "pending_internal"} />
                </div>
              ))
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
