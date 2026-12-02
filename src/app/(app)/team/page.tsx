import { hasOrganizationWideOwnerAccess } from "@/lib/rbac/organization-visibility";
import { resolveMemberEmails } from "@/services/supabase/member-emails.server";
import { readOrganizationRows } from "@/services/supabase/organization-read";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import {
  getWorkspaceContext,
  requireInternalAccess,
} from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import {
  Card,
  FieldLabel,
  Input,
  ParticleButton,
  Select,
  StatusPill,
  SubmitButton,
  Textarea,
} from "@/components/ui";
import { InviteMemberForm } from "@/components/invite-member-form";
import {
  createLeaveRequest,
  updateLeaveStatus,
  updateMyProfile,
} from "@/lib/actions";
import {
  TeamDirectoryView,
  type TeamMemberCardItem,
} from "@/modules/team/components/TeamDirectoryView";

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  const supabase = await createClient();

  const [membersRes, deptsRes, clientsRes, leaveRes, myProfileRes] =
    await Promise.all([
      readOrganizationRows(
        ctx,
        supabase
          .from("memberships")
          .select(
            "id, user_id, role, department, department_id, created_at, profiles(full_name, avatar_url, bio, job_title, department_id, skills, availability_status, weekly_capacity_hours, hourly_rate)",
          )
          .eq("organization_id", ctx.organizationId)
          .order("created_at", { ascending: true })
          .limit(200),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("departments")
          .select("id, name")
          .eq("organization_id", ctx.organizationId),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("clients")
          .select("id, name")
          .eq("organization_id", ctx.organizationId),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("leave_requests")
          .select("*, profiles!leave_requests_user_id_fkey(full_name)")
          .eq("organization_id", ctx.organizationId)
          .order("start_date", { ascending: false })
          .limit(50),
      ),
      supabase.from("profiles").select("*").eq("id", ctx.user.id).maybeSingle(),
    ]);

  type MemberJoin = {
    id: string;
    user_id: string;
    role: string;
    department: string | null;
    department_id: string | null;
    created_at: string;
    profiles: {
      full_name: string | null;
      avatar_url: string | null;
      bio: string | null;
      job_title: string | null;
      department_id: string | null;
      skills: string[] | null;
      availability_status: string | null;
      weekly_capacity_hours: number | null;
      hourly_rate: number | null;
    } | null;
  };

  const rawMembers = (membersRes.data ?? []) as unknown as MemberJoin[];
  const deptNameById = new Map<string, string>(
    ((deptsRes.data ?? []) as Array<{ id: string; name: string }>).map((d) => [
      d.id,
      d.name,
    ]),
  );

  const emailByUserId = new Map<string, string>();
  try {
    if (hasOrganizationWideOwnerAccess(ctx)) {
      const resolved = await resolveMemberEmails(
        rawMembers.map((m) => m.user_id),
      );
      for (const [id, email] of resolved) emailByUserId.set(id, email);
    } else {
      const admin = createAdminClient();
      const { data: authList } = await admin.auth.admin.listUsers({
        perPage: 200,
      });
      for (const u of authList?.users ?? []) {
        if (u.id && u.email) emailByUserId.set(u.id, u.email);
      }
    }
  } catch (error) {
    if (hasOrganizationWideOwnerAccess(ctx)) throw error;
    // Non-fatal fallback
  }

  const members: TeamMemberCardItem[] = rawMembers.map((m) => ({
    id: m.id,
    userId: m.user_id,
    fullName: m.profiles?.full_name ?? "Workspace Member",
    email: emailByUserId.get(m.user_id) ?? "",
    avatarUrl: m.profiles?.avatar_url ?? null,
    bio: m.profiles?.bio ?? null,
    jobTitle: m.profiles?.job_title ?? null,
    role: m.role,
    departmentName:
      (m.department_id ? deptNameById.get(m.department_id) : null) ?? null,
    availabilityStatus: m.profiles?.availability_status ?? "available",
    weeklyCapacityHours: Number(m.profiles?.weekly_capacity_hours ?? 40),
    hourlyRate:
      m.profiles?.hourly_rate != null ? Number(m.profiles.hourly_rate) : null,
    skills: Array.isArray(m.profiles?.skills) ? m.profiles.skills : [],
    joinedLabel: format(new Date(m.created_at), "dd MMM yyyy"),
  }));

  const isAdmin = ["owner", "admin", "department_manager"].includes(ctx.role);
  const canViewRates = ["owner", "admin", "finance_manager"].includes(ctx.role);
  const myProfile = myProfileRes.data;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Team Members"
        description="Click any teammate to view their profile, photo, bio, skills, and availability."
      />

      {["owner", "admin"].includes(ctx.role) && (
        <InviteMemberForm
          clients={(clientsRes.data ?? []) as { id: string; name: string }[]}
        />
      )}

      {/* Interactive Team Directory with Profile Photos & Details Modal */}
      <TeamDirectoryView
        initialMemberId={(await searchParams).member}
        members={members}
        canViewRates={canViewRates}
        organizationName={ctx.organizationName}
      />

      {/* My Profile + Leave Management */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">My Employee Profile</h2>
          <form
            action={updateMyProfile}
            className="mt-4 grid gap-3 sm:grid-cols-2"
          >
            <div>
              <FieldLabel>Full Name</FieldLabel>
              <Input
                name="full_name"
                defaultValue={myProfile?.full_name ?? ""}
              />
            </div>
            <div>
              <FieldLabel>Job Designation</FieldLabel>
              <Input
                name="job_title"
                defaultValue={myProfile?.job_title ?? ""}
                placeholder="Creative Director, Strategist..."
              />
            </div>
            <div>
              <FieldLabel>Department</FieldLabel>
              <Input
                readOnly
                value={
                  rawMembers.find((m) => m.user_id === ctx.user.id)
                    ?.department_id
                    ? (deptNameById.get(
                        rawMembers.find((m) => m.user_id === ctx.user.id)!
                          .department_id!,
                      ) ?? "Assigned")
                    : "No department"
                }
              />
              <p className="mt-1 text-xs text-muted">
                Managed through Departments.
              </p>
            </div>
            <div>
              <FieldLabel>Availability</FieldLabel>
              <Select
                name="availability_status"
                defaultValue={myProfile?.availability_status ?? "available"}
              >
                <option value="available">Available</option>
                <option value="busy">Busy</option>
                <option value="on_leave">On Leave</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Weekly Capacity (Hours)</FieldLabel>
              <Input
                name="weekly_capacity_hours"
                type="number"
                defaultValue={myProfile?.weekly_capacity_hours ?? 40}
              />
            </div>
            <div>
              <FieldLabel>Hourly Cost Rate (LKR)</FieldLabel>
              <Input
                name="hourly_rate"
                type="number"
                step="0.01"
                defaultValue={myProfile?.hourly_rate ?? ""}
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Skills (comma-separated)</FieldLabel>
              <Input
                name="skills"
                defaultValue={(myProfile?.skills ?? []).join(", ")}
                placeholder="Brand Design, Meta Ads, Video Editing"
              />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <ParticleButton
                type="submit"
                pendingLabel="Saving..."
                successLabel="Saved"
              >
                Save Profile
              </ParticleButton>
            </div>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">Leave Management</h2>
          <form
            action={createLeaveRequest}
            className="mt-4 grid gap-3 sm:grid-cols-3"
          >
            <Select name="leave_type" defaultValue="annual">
              <option value="annual">Annual Leave</option>
              <option value="sick">Sick Leave</option>
              <option value="casual">Casual Leave</option>
              <option value="remote">Remote Work</option>
            </Select>
            <Input name="start_date" type="date" required />
            <Input name="end_date" type="date" required />
            <Textarea
              name="reason"
              rows={2}
              placeholder="Reason / handover notes"
              className="sm:col-span-3"
            />
            <div className="sm:col-span-3 flex justify-end">
              <SubmitButton size="sm" pendingText="Submitting...">
                Submit Leave Request
              </SubmitButton>
            </div>
          </form>
          <div className="mt-5 divide-y divide-line border-t border-line">
            {(leaveRes.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                No leave requests submitted.
              </p>
            ) : (
              (leaveRes.data ?? []).map((lr) => (
                <div
                  key={lr.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-ink">
                      {(lr.profiles as { full_name?: string } | null)
                        ?.full_name ?? "Member"}{" "}
                      · <span className="capitalize">{lr.leave_type}</span>
                    </div>
                    <div className="text-muted">
                      {lr.start_date} → {lr.end_date}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusPill value={lr.status} />
                    {isAdmin && lr.status === "pending" && (
                      <>
                        <form
                          action={updateLeaveStatus.bind(
                            null,
                            lr.id,
                            "approved",
                          )}
                        >
                          <SubmitButton
                            size="sm"
                            variant="primary"
                            pendingText="Approving..."
                          >
                            Approve
                          </SubmitButton>
                        </form>
                        <form
                          action={updateLeaveStatus.bind(
                            null,
                            lr.id,
                            "rejected",
                          )}
                        >
                          <SubmitButton
                            size="sm"
                            variant="outline"
                            pendingText="Rejecting..."
                          >
                            Reject
                          </SubmitButton>
                        </form>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
