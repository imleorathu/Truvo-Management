export type UserProfileData = {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  job_title: string | null;
  department_id: string | null;
  hourly_rate: number | null;
  availability_status: string;
  weekly_capacity_hours: number;
  skills: string[];
  role: string;
  organizationName: string;
  created_at: string | null;
};

export type ProfileActivityRow = {
  id: string;
  action: string;
  summary: string | null;
  created_at: string;
};

export type ProfilePageData = {
  profile: UserProfileData;
  departments: { id: string; name: string }[];
  recentActivity: ProfileActivityRow[];
  stats: {
    assignedTasks: number;
    completedTasks: number;
    monthlyAttendanceDays: number;
    monthlyWorkMinutes: number;
  };
};
