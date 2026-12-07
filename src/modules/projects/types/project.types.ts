export type ProjectViewMode = "kanban" | "list" | "table" | "calendar" | "gantt";

export type ProjectRecord = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  client_id: string | null;
  department_id: string | null;
  manager_id: string | null;
  created_by?: string | null;
  start_date: string | null;
  due_date: string | null;
  budget: number | null;
  archived: boolean;
  created_at: string;
};

export type ProjectOption = {
  id: string;
  name: string;
  role?: string;
  avatarUrl?: string | null;
  departmentName?: string | null;
};

export type ProjectTemplateRecord = {
  id: string;
  name: string;
  default_tasks: string[];
};

export type ProjectsPageData = {
  projects: ProjectRecord[];
  clients: ProjectOption[];
  departments: ProjectOption[];
  members: ProjectOption[];
  templates: ProjectTemplateRecord[];
  canCreateProject: boolean;
  canViewFinancials: boolean;
};

export type ProjectMemberRecord = {
  id: string;
  user_id: string;
  project_role: string;
  org_role?: string | null;
  email?: string | null;
  full_name: string;
  job_title: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type ProjectMemberProgressRow = {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  role: string | null;
  assignedTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  completionPct: number;
  status: "completed" | "in_progress" | "not_started" | "unassigned";
  tasks: {
    id: string;
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
    memberStatus: "pending" | "in_progress" | "completed";
  }[];
};

export type ProjectTeamCompletionOverview = {
  totalProjectMembers: number;
  membersWithWork: number;
  completedMembers: number;
  inProgressMembers: number;
  notStartedMembers: number;
  unassignedMembers: number;
  memberCompletionPct: number;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  taskCompletionPct: number;
  totalAssignments: number;
  completedAssignments: number;
  assignmentCompletionPct: number;
  members: ProjectMemberProgressRow[];
};

export type ProjectDetailData = {
  project: ProjectRecord & { client_name: string | null };
  tasks: {
    id: string;
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
    estimated_hours: number | null;
    assignee_id?: string | null;
    assignee_ids?: string[];
    completed_assignee_ids?: string[];
    in_progress_assignee_ids?: string[];
  }[];
  milestones: {
    id: string;
    title: string;
    due_date: string | null;
    status: string;
  }[];
  files: {
    id: string;
    file_name: string;
    mime_type: string | null;
  }[];
  comments: {
    id: string;
    body: string;
    created_at: string;
    author_name: string;
  }[];
  projectMembers: ProjectMemberRecord[];
  projectMembersError?: string | null;
  teamCompletion?: ProjectTeamCompletionOverview | null;
  canViewTeamProgress: boolean;
  orgMembers: ProjectOption[];
  canViewTeam: boolean;
  canViewFinancials: boolean;
  canManageMembers: boolean;
  canUpdateStatus: boolean;
  totalInvoiced: number | null;
  totalExpenses: number | null;
};
