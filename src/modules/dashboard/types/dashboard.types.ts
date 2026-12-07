export type DashboardRoleTier =
  "owner_admin" | "project_manager" | "team_member";

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "last_7_days"
  | "last_30_days"
  | "last_90_days"
  | "this_month"
  | "last_month"
  | "this_year"
  | "custom";

export type DashboardKpiKey =
  | "active_projects"
  | "overdue_tasks"
  | "due_today"
  | "attendance_today"
  | "hours_logged"
  | "completed_tasks";

export type ProjectFilterTab = "all" | "active" | "at_risk" | "completed";

export type TaskMonitorTab =
  | "my_tasks"
  | "due_today"
  | "overdue"
  | "in_progress"
  | "blocked"
  | "completed";

export type DashboardProjectRow = {
  id: string;
  title: string;
  status: string;
  priority: string;
  client_id: string | null;
  manager_id: string | null;
  department_id: string | null;
  start_date: string | null;
  due_date: string | null;
  created_at: string;
};

export type DashboardTaskRow = {
  id: string;
  project_id: string;
  title: string;
  status: string;
  priority: string;
  assignee_id: string | null;
  assignee_ids?: string[];
  completed_assignee_ids?: string[];
  my_assignment_completed?: boolean;
  reviewer_id: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  created_at: string;
  updated_at: string;
};

export type DashboardClientRow = {
  id: string;
  name: string;
  status: string;
};

export type DashboardDepartmentRow = {
  id: string;
  name: string;
};

export type DashboardApprovalRow = {
  id: string;
  title: string;
  project_id: string | null;
  status: string;
  created_at: string;
};

export type DashboardMemberRow = {
  user_id: string;
  role: string;
  full_name: string;
  avatar_url?: string | null;
  department_id: string | null;
  department_name: string | null;
  weekly_capacity_hours: number | null;
  availability_status: string | null;
};

export type DashboardAttendanceRow = {
  id: string;
  user_id: string;
  work_date: string;
  clock_in_at: string;
  clock_out_at: string | null;
  worked_minutes: number;
  status: string;
  is_late: boolean;
  approval_status: string;
};

export type DashboardLeaveRow = {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  status: string;
};

export type DashboardWorkLogRow = {
  id: string;
  user_id: string;
  project_id: string | null;
  task_id: string | null;
  description: string | null;
  duration_minutes: number;
  billable: boolean;
  work_date: string;
  approval_status: string;
};

export type DashboardMilestoneRow = {
  id: string;
  project_id: string;
  title: string;
  due_date: string | null;
  status: string;
};

export type DashboardActivityRow = {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_avatar_url?: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  summary: string | null;
  created_at: string;
};

import type { DashboardPresetKey, Permission } from "@/lib/rbac/permissions";

export type DashboardFinanceInvoiceRow = {
  id: string;
  invoice_number: string;
  amount: number;
  currency: string;
  status: string;
  due_date: string | null;
  client_name: string;
};

export type DashboardFinanceSeriesPoint = {
  period: string;
  label: string;
  revenue: number;
  expenses: number;
};

export type DashboardInvoiceStatusBucket = {
  status: string;
  label: string;
  count: number;
  amount: number;
};

export type DashboardFinanceSummary = {
  totalBilled: number;
  totalCollected: number;
  outstandingAmount: number;
  paidInvoiceCount: number;
  pendingInvoiceCount: number;
  totalExpenses: number;
  activeRetainerMrr: number;
  activeRetainerCount: number;
  netMargin: number;
  recentInvoices: DashboardFinanceInvoiceRow[];
  financeSeries?: DashboardFinanceSeriesPoint[];
  invoiceStatusBreakdown?: DashboardInvoiceStatusBucket[];
};

export type DashboardPayload = {
  organizationSummary?: {
    totalUsers: number;
    totalProjects: number;
    completedProjects: number;
    totalClients: number;
    totalTasks: number;
    pendingTasks: number;
  };
  organizationName: string;
  userId: string;
  userFullName: string;
  role: string;
  roleTier: DashboardRoleTier;
  permissions?: Permission[];
  dashboardPreset?: DashboardPresetKey;
  todayIso: string;
  fetchedAt: string;
  isSample?: boolean;
  projects: DashboardProjectRow[];
  tasks: DashboardTaskRow[];
  myTasks?: DashboardTaskRow[];
  clients: DashboardClientRow[];
  departments: DashboardDepartmentRow[];
  approvals: DashboardApprovalRow[];
  members: DashboardMemberRow[];
  attendance: DashboardAttendanceRow[];
  leaves: DashboardLeaveRow[];
  workLogs: DashboardWorkLogRow[];
  milestones: DashboardMilestoneRow[];
  activities: DashboardActivityRow[];
  finance?: DashboardFinanceSummary | null;
};

export type DateRangeWindow = {
  preset: DateRangePreset;
  startIso: string;
  endIso: string;
  prevStartIso: string;
  prevEndIso: string;
  dayCount: number;
  isPartial: boolean;
  label: string;
  baselineLabel: string;
};

export type DashboardFiltersState = {
  preset: DateRangePreset;
  customStart: string;
  customEnd: string;
  memberId: string;
  projectId: string;
  selectedKpi: DashboardKpiKey;
  projectTab: ProjectFilterTab;
  taskTab: TaskMonitorTab;
};

export type KpiCardMetric = {
  key: DashboardKpiKey;
  label: string;
  valueDisplay: string;
  rawValue: number;
  baseline: string;
  deltaState: "attention" | "neutral";
  tooltip: string;
  sparkline: number[];
  isEstimate?: boolean;
};

export type AttentionSeverity = "critical" | "high" | "medium";

export type AttentionCategory =
  | "overdue_task"
  | "blocked_task"
  | "unassigned_task"
  | "project_risk"
  | "pending_review"
  | "attendance_exception"
  | "overload";

export type AttentionItem = {
  id: string;
  category: AttentionCategory;
  severity: AttentionSeverity;
  title: string;
  context: string;
  ownerName: string;
  priority: string;
  dueLabel: string;
  statusLabel: string;
  actionLabel: string;
  actionHref: string;
  sortRank: number;
  sortDate: string;
};

export type ProjectHealthRow = {
  id: string;
  title: string;
  clientName: string;
  managerName: string;
  teamCount: number;
  status: string;
  dueDate: string | null;
  totalTasks: number;
  completedTasks: number;
  completionPct: number;
  expectedPct: number | null;
  scheduleGapPp: number | null;
  isAtRisk: boolean;
  riskReason: string | null;
  milestonesDone: number;
  milestonesTotal: number;
};

export type TeamWorkloadRow = {
  avatarUrl?: string | null;
  userId: string;
  fullName: string;
  departmentName: string | null;
  assignedTasks: number;
  completedTasks: number;
  overdueTasks: number;
  estimatedOpenHours: number;
  weeklyCapacityHours: number | null;
  utilizationPct: number | null;
  isOverloaded: boolean;
};

export type AttendanceCellState =
  | "present"
  | "remote"
  | "late"
  | "half_day"
  | "on_leave"
  | "absent"
  | "missing";

export type AttendanceOverviewData = {
  present: number;
  late: number;
  onLeave: number;
  absent: number;
  missing: number;
  totalTrackedMembers: number;
  attendanceRatePct: number | null;
  days: { iso: string; label: string }[];
  rows: {
    userId: string;
    fullName: string;
    cells: { iso: string; state: AttendanceCellState; detail: string }[];
  }[];
};

export type WorkLogOverviewData = {
  totalMinutes: number;
  billableMinutes: number;
  nonBillableMinutes: number;
  dailySeries: { iso: string; label: string; minutes: number }[];
  contributors: {
    userId: string;
    fullName: string;
    minutes: number;
    billableMinutes: number;
  }[];
};

export type TrendPoint = {
  iso: string;
  label: string;
  current: number;
  previous: number;
  annotation?: string;
};

export type DashboardComputedMetrics = {
  window: DateRangeWindow;
  kpis: KpiCardMetric[];
  attentionItems: AttentionItem[];
  projectHealth: ProjectHealthRow[];
  filteredTasks: Record<TaskMonitorTab, DashboardTaskRow[]>;
  workload: TeamWorkloadRow[];
  attendance: AttendanceOverviewData;
  workLogs: WorkLogOverviewData;
  trend: {
    metricKey: DashboardKpiKey;
    title: string;
    unit: string;
    totalCurrent: number;
    totalPrevious: number;
    points: TrendPoint[];
  };
  activities: DashboardActivityRow[];
  upcomingDeadlines: {
    id: string;
    title: string;
    kind: "Project" | "Task";
    dueIso: string;
    href: string;
    status: string;
    isOverdue: boolean;
  }[];
  isEmptyWorkspace: boolean;
};
