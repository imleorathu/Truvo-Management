export type AttendanceStatus =
  | "present"
  | "late"
  | "half_day"
  | "remote"
  | "absent"
  | "on_leave";

export type AttendanceApprovalStatus =
  | "approved"
  | "pending_correction"
  | "rejected";

export type AttendanceRecord = {
  id: string;
  organization_id: string;
  user_id: string;
  work_date: string;
  clock_in_at: string;
  clock_out_at: string | null;
  break_started_at: string | null;
  break_minutes: number;
  worked_minutes: number;
  status: AttendanceStatus;
  is_late: boolean;
  timezone: string;
  notes: string | null;
  correction_note: string | null;
  approval_status: AttendanceApprovalStatus;
  approved_by: string | null;
  created_at: string;
  user_name: string;
  user_avatar_url?: string | null;
};

export type AttendancePageData = {
  todayDate: string;
  currentUserId: string;
  canApprove: boolean;
  myTodayRecord: AttendanceRecord | null;
  records: AttendanceRecord[];
  members: { id: string; name: string }[];
};
