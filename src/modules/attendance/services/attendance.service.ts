import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/services/supabase/server";
import { getLocalWorkDate } from "@/utils";
import type { WorkspaceContext } from "@/types";
import type {
  AttendanceApprovalStatus,
  AttendancePageData,
  AttendanceRecord,
  AttendanceStatus,
} from "../types/attendance.types";

type AttendanceRowJoin = {
  id: string;
  organization_id: string;
  user_id: string;
  work_date: string;
  clock_in_at: string;
  clock_out_at: string | null;
  break_started_at: string | null;
  break_minutes: number;
  worked_minutes: number;
  status: string;
  is_late: boolean;
  timezone: string;
  notes: string | null;
  correction_note: string | null;
  approval_status: string;
  approved_by: string | null;
  created_at: string;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
};

type MemberJoin = {
  user_id: string;
  role: string;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
};

export async function getAttendancePageData(
  ctx: WorkspaceContext,
): Promise<AttendancePageData> {
  const supabase = await createClient();
  const todayDate = getLocalWorkDate();

  const [recordsRes, membersRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("attendance_records")
        .select(
          "*, profiles!attendance_records_user_id_fkey(full_name, avatar_url)",
        )
        .eq("organization_id", ctx.organizationId)
        .order("work_date", { ascending: false })
        .order("clock_in_at", { ascending: false })
        .limit(200),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("memberships")
        .select("user_id, role, profiles(full_name, avatar_url)")
        .eq("organization_id", ctx.organizationId),
    ),
  ]);

  const records: AttendanceRecord[] = (
    (recordsRes.data ?? []) as unknown as AttendanceRowJoin[]
  ).map((r) => ({
    id: r.id,
    organization_id: r.organization_id,
    user_id: r.user_id,
    work_date: r.work_date,
    clock_in_at: r.clock_in_at,
    clock_out_at: r.clock_out_at,
    break_started_at: r.break_started_at,
    break_minutes: Number(r.break_minutes ?? 0),
    worked_minutes: Number(r.worked_minutes ?? 0),
    status: (r.status as AttendanceStatus) || "present",
    is_late: Boolean(r.is_late),
    timezone: r.timezone || "Asia/Colombo",
    notes: r.notes,
    correction_note: r.correction_note,
    approval_status:
      (r.approval_status as AttendanceApprovalStatus) || "approved",
    approved_by: r.approved_by,
    created_at: r.created_at,
    user_avatar_url: r.profiles?.avatar_url ?? null,
    user_name: r.profiles?.full_name ?? "Team member",
  }));

  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team member",
    }));

  const myTodayRecord =
    records.find(
      (r) => r.user_id === ctx.user.id && r.work_date === todayDate,
    ) ?? null;

  return {
    todayDate,
    currentUserId: ctx.user.id,
    canApprove: [
      "owner",
      "admin",
      "department_manager",
      "project_manager",
    ].includes(ctx.role),
    myTodayRecord,
    records,
    members,
  };
}
