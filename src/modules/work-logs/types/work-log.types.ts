export type WorkLogEntry = {
  user_id?: string;
  id: string;
  description: string | null;
  duration_minutes: number;
  billable: boolean;
  work_date: string;
  is_running: boolean;
  started_at: string | null;
  approval_status: string;
  project_id: string | null;
  project_title: string | null;
  task_title: string | null;
  user_name: string;
  user_avatar_url?: string | null;
};

export type WorkLogsPageData = {
  entries: WorkLogEntry[];
  projects: { id: string; title: string }[];
  tasks: { id: string; title: string }[];
  canApprove: boolean;
};
