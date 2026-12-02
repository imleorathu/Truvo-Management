import { createClient } from "@/services/supabase/server";
import { getLocalWorkDate } from "@/utils";
import type { WorkspaceContext } from "@/types";
import type { ProfileActivityRow, ProfilePageData } from "../types/profile.types";

export async function getProfilePageData(
  ctx: WorkspaceContext
): Promise<ProfilePageData> {
  const supabase = await createClient();
  const monthStart = `${getLocalWorkDate().slice(0, 7)}-01`;

  const [profileRes, deptsRes, activityRes, tasksRes, attendanceRes, timeRes, membershipRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, avatar_url, bio, job_title, department_id, hourly_rate, availability_status, weekly_capacity_hours, skills, created_at"
        )
        .eq("id", ctx.user.id)
        .maybeSingle(),
      supabase
        .from("departments")
        .select("id, name").is("archived_at", null)
        .eq("organization_id", ctx.organizationId)
        .order("name"),
      supabase
        .from("activity_logs")
        .select("id, action, summary, created_at")
        .eq("organization_id", ctx.organizationId)
        .eq("actor_id", ctx.user.id)
        .order("created_at", { ascending: false })
        .limit(12),
      supabase
        .from("tasks")
        .select("status")
        .eq("organization_id", ctx.organizationId)
        .eq("assignee_id", ctx.user.id),
      supabase
        .from("attendance_records")
        .select("id")
        .eq("organization_id", ctx.organizationId)
        .eq("user_id", ctx.user.id)
        .gte("work_date", monthStart),
      supabase
        .from("time_entries")
        .select("duration_minutes")
        .eq("organization_id", ctx.organizationId)
        .eq("user_id", ctx.user.id)
        .gte("work_date", monthStart),
      supabase.from("memberships").select("department_id").eq("organization_id", ctx.organizationId).eq("user_id", ctx.user.id).maybeSingle(),
    ]);

  const raw = profileRes.data as {
    full_name?: string | null;
    avatar_url?: string | null;
    bio?: string | null;
    job_title?: string | null;
    department_id?: string | null;
    hourly_rate?: number | null;
    availability_status?: string | null;
    weekly_capacity_hours?: number | null;
    skills?: string[] | null;
    created_at?: string | null;
  } | null;

  const tasks = tasksRes.data ?? [];
  const monthlyWorkMinutes = (timeRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.duration_minutes ?? 0),
    0
  );

  return {
    profile: {
      id: ctx.user.id,
      email: ctx.user.email ?? "",
      full_name: raw?.full_name ?? ctx.user.fullName,
      avatar_url: raw?.avatar_url ?? null,
      bio: raw?.bio ?? null,
      job_title: raw?.job_title ?? null,
      department_id: membershipRes.data?.department_id ?? null,
      hourly_rate: raw?.hourly_rate != null ? Number(raw.hourly_rate) : null,
      availability_status: raw?.availability_status ?? "available",
      weekly_capacity_hours: Number(raw?.weekly_capacity_hours ?? 40),
      skills: Array.isArray(raw?.skills) ? raw.skills : [],
      role: ctx.role,
      organizationName: ctx.organizationName,
      created_at: raw?.created_at ?? null,
    },
    departments: (deptsRes.data ?? []) as { id: string; name: string }[],
    recentActivity: (activityRes.data ?? []) as ProfileActivityRow[],
    stats: {
      assignedTasks: tasks.length,
      completedTasks: tasks.filter((t) => t.status === "completed").length,
      monthlyAttendanceDays: (attendanceRes.data ?? []).length,
      monthlyWorkMinutes,
    },
  };
}
