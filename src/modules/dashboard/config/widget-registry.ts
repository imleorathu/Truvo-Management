import type { DashboardPresetKey, Permission } from "@/lib/rbac/permissions";

export type DashboardWidgetId =
  | "financeSummary"
  | "myWorkSummary"
  | "attentionCenter"
  | "projectHealth"
  | "taskMonitoring"
  | "trendChart"
  | "teamWorkload"
  | "attendanceOverview"
  | "workLogOverview"
  | "recentActivity";

export type DashboardWidgetDefinition = {
  id: DashboardWidgetId;
  title: string;
  permission: Permission;
  dataSource: string;
  colSpan: "full" | "half" | "seven" | "five" | "quarter";
};

/**
 * Centralized, declarative Dashboard Widget Registry.
 * Every widget declares its required permission and data source.
 * Unauthorized widgets are never mounted and never fetch protected data.
 */
export const DASHBOARD_WIDGET_REGISTRY: Record<
  DashboardWidgetId,
  DashboardWidgetDefinition
> = {
  financeSummary: {
    id: "financeSummary",
    title: "Business & Finance Overview",
    permission: "finance.view",
    dataSource: "dashboard.finance",
    colSpan: "full",
  },
  myWorkSummary: {
    id: "myWorkSummary",
    title: "My Works & Assigned Tasks",
    permission: "tasks.view",
    dataSource: "dashboard.myTasks",
    colSpan: "seven",
  },
  attentionCenter: {
    id: "attentionCenter",
    title: "Needs Attention",
    permission: "dashboard.view",
    dataSource: "dashboard.attention",
    colSpan: "seven",
  },
  projectHealth: {
    id: "projectHealth",
    title: "Project Health",
    permission: "projects.view",
    dataSource: "dashboard.projects",
    colSpan: "five",
  },
  taskMonitoring: {
    id: "taskMonitoring",
    title: "Task Monitoring",
    permission: "tasks.view",
    dataSource: "dashboard.tasks",
    colSpan: "half",
  },
  trendChart: {
    id: "trendChart",
    title: "Operational Trend",
    permission: "dashboard.view",
    dataSource: "dashboard.trend",
    colSpan: "half",
  },
  teamWorkload: {
    id: "teamWorkload",
    title: "Team Workload",
    permission: "team.workload.view",
    dataSource: "dashboard.team.workload",
    colSpan: "quarter",
  },
  attendanceOverview: {
    id: "attendanceOverview",
    title: "Attendance",
    permission: "attendance.view",
    dataSource: "dashboard.attendance",
    colSpan: "quarter",
  },
  workLogOverview: {
    id: "workLogOverview",
    title: "Work Logs",
    permission: "worklogs.view",
    dataSource: "dashboard.workLogs",
    colSpan: "quarter",
  },
  recentActivity: {
    id: "recentActivity",
    title: "Recent Activity & Deadlines",
    permission: "dashboard.view",
    dataSource: "dashboard.activity",
    colSpan: "quarter",
  },
};

/**
 * Declarative role-based widget ordering rendered by ONE shared RoleBasedDashboard engine.
 */
export const ROLE_DASHBOARD_LAYOUTS: Record<
  DashboardPresetKey,
  DashboardWidgetId[]
> = {
  owner: [
    "attentionCenter",
    "projectHealth",
    "taskMonitoring",
    "trendChart",
    "financeSummary",
    "teamWorkload",
    "attendanceOverview",
    "workLogOverview",
    "recentActivity",
  ],
  finance_head: [
    "financeSummary",
    "attentionCenter",
    "projectHealth",
    "trendChart",
    "taskMonitoring",
    "attendanceOverview",
    "workLogOverview",
    "recentActivity",
  ],
  project_manager: [
    "attentionCenter",
    "projectHealth",
    "taskMonitoring",
    "trendChart",
    "teamWorkload",
    "attendanceOverview",
    "workLogOverview",
    "recentActivity",
  ],
  team_member: [
    "myWorkSummary",
    "projectHealth",
    "taskMonitoring",
    "trendChart",
    "attendanceOverview",
    "workLogOverview",
    "recentActivity",
  ],
};
