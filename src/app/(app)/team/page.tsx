import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext, requireInternalAccess } from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { Button, Card, FieldLabel, Input, ParticleButton, Select, StatusPill, Textarea } from "@/components/ui";
import { InviteMemberForm } from "@/components/invite-member-form";
import { createLeaveRequest, updateLeaveStatus, updateMyProfile } from "@/lib/actions";

export default async function TeamPage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  const supabase = await createClient();

  const [membersRes, deptsRes, clientsRes, leaveRes, myProfileRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("id, user_id, role, department, created_at, profiles(full_name, job_title, skills, availability_status, weekly_capacity_hours, hourly_rate)")
      .eq("organization_id", ctx.organizationId),
    supabase.from("departments").select("id, name").eq("organization_id", ctx.organizationId),
    supabase.from("clients").select("id, name").eq("organization_id", ctx.organizationId),
    supabase
      .from("leave_requests")
      .select("*, profiles!leave_requests_user_id_fkey(full_name)")
      .eq("organization_id", ctx.organizationId)
      .order("start_date", { ascending: false }),
    supabase.from("profiles").select("*").eq("id", ctx.user.id).maybeSingle(),
  ]);

  type MemberJoin = {
    id: string;
    user_id: string;
    role: string;
    department: string | null;
    profiles: {
      full_name: string | null;
      job_title: string | null;
      skills: string[] | null;
      availability_status: string | null;
      weekly_capacity_hours: number | null;
      hourly_rate: number | null;
    } | null;
  };

  const members = (membersRes.data ?? []) as unknown as MemberJoin[];
  const isAdmin = ["owner", "admin", "department_manager"].includes(ctx.role);
  const canViewRates = ["owner", "admin", "finance_manager"].includes(ctx.role);
  const myProfile = myProfileRes.data;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Team Members"
        description="Agency directory, roles, skills, availability, invitations, and leave management."
      />

      {["owner", "admin"].includes(ctx.role) && (
        <InviteMemberForm clients={(clientsRes.data ?? []) as { id: string; name: string }[]} />
      )}

      {/* Team Directory */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {members.map((m) => (
          <Card key={m.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-ink">
                  {m.profiles?.full_name ?? "Workspace Member"}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {m.profiles?.job_title ?? m.role.replaceAll("_", " ")}
                </div>
              </div>
              <StatusPill value={m.profiles?.availability_status ?? "available"} />
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <StatusPill value={m.role} />
              {(m.profiles?.skills ?? []).map((skill) => (
                <span key={skill} className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-muted">
                  {skill}
                </span>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
              <span>Capacity: {m.profiles?.weekly_capacity_hours ?? 40}h / week</span>
              {canViewRates && (
                <span>{m.profiles?.hourly_rate ? `LKR ${m.profiles.hourly_rate}/hr` : "Rate not set"}</span>
              )}
            </div>
          </Card>
        ))}
      </div>

      {/* My Profile + Leave Management */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">My Employee Profile</h2>
          <form action={updateMyProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Full Name</FieldLabel>
              <Input name="full_name" defaultValue={myProfile?.full_name ?? ""} />
            </div>
            <div>
              <FieldLabel>Job Designation</FieldLabel>
              <Input name="job_title" defaultValue={myProfile?.job_title ?? ""} placeholder="Creative Director, Strategist..." />
            </div>
            <div>
              <FieldLabel>Department</FieldLabel>
              <Select name="department_id" defaultValue={myProfile?.department_id ?? ""}>
                <option value="">None</option>
                {(deptsRes.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel>Availability</FieldLabel>
              <Select name="availability_status" defaultValue={myProfile?.availability_status ?? "available"}>
                <option value="available">Available</option>
                <option value="busy">Busy</option>
                <option value="on_leave">On Leave</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Weekly Capacity (Hours)</FieldLabel>
              <Input name="weekly_capacity_hours" type="number" defaultValue={myProfile?.weekly_capacity_hours ?? 40} />
            </div>
            <div>
              <FieldLabel>Hourly Cost Rate (LKR)</FieldLabel>
              <Input name="hourly_rate" type="number" step="0.01" defaultValue={myProfile?.hourly_rate ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Skills (comma-separated)</FieldLabel>
              <Input name="skills" defaultValue={(myProfile?.skills ?? []).join(", ")} placeholder="Brand Design, Meta Ads, Video Editing" />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <ParticleButton type="submit" pendingLabel="Saving..." successLabel="Saved">Save Profile</ParticleButton>
            </div>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="text-sm font-medium text-ink">Leave Management</h2>
          <form action={createLeaveRequest} className="mt-4 grid gap-3 sm:grid-cols-3">
            <Select name="leave_type" defaultValue="annual">
              <option value="annual">Annual Leave</option>
              <option value="sick">Sick Leave</option>
              <option value="casual">Casual Leave</option>
              <option value="remote">Remote Work</option>
            </Select>
            <Input name="start_date" type="date" required />
            <Input name="end_date" type="date" required />
            <Textarea name="reason" rows={2} placeholder="Reason / handover notes" className="sm:col-span-3" />
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit" size="sm">Submit Leave Request</Button>
            </div>
          </form>
          <div className="mt-5 divide-y divide-line border-t border-line">
            {(leaveRes.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No leave requests submitted.</p>
            ) : (
              (leaveRes.data ?? []).map((lr) => (
                <div key={lr.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <div className="font-bold text-ink">
                      {(lr.profiles as { full_name?: string } | null)?.full_name ?? "Member"} · <span className="capitalize">{lr.leave_type}</span>
                    </div>
                    <div className="text-muted">{lr.start_date} → {lr.end_date}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusPill value={lr.status} />
                    {isAdmin && lr.status === "pending" && (
                      <>
                        <form action={updateLeaveStatus.bind(null, lr.id, "approved")}>
                          <Button size="sm" variant="primary">Approve</Button>
                        </form>
                        <form action={updateLeaveStatus.bind(null, lr.id, "rejected")}>
                          <Button size="sm" variant="outline">Reject</Button>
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
