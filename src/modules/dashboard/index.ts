export { DashboardPage } from "./components/DashboardPage";
export { DashboardHeader } from "./components/DashboardHeader";
export { DashboardFilters } from "./components/DashboardFilters";
export { DashboardKpiStrip } from "./components/DashboardKpiStrip";
export { DashboardKpiCard } from "./components/DashboardKpiCard";
export { AttentionCenter } from "./components/AttentionCenter";
export { ProjectHealthPanel } from "./components/ProjectHealthPanel";
export { TaskMonitoringPanel } from "./components/TaskMonitoringPanel";
export { TeamWorkloadPanel } from "./components/TeamWorkloadPanel";
export { AttendanceOverview } from "./components/AttendanceOverview";
export { WorkLogOverview } from "./components/WorkLogOverview";
export { DashboardTrendChart } from "./components/DashboardTrendChart";
export { RecentActivityPanel } from "./components/RecentActivityPanel";
export { DashboardEmptyState } from "./components/DashboardEmptyState";
export { DashboardSkeleton } from "./components/DashboardSkeleton";

export { useDashboard } from "./hooks/useDashboard";
export { useDashboardFilters } from "./hooks/useDashboardFilters";
export { useDashboardMetrics } from "./hooks/useDashboardMetrics";

export { getDashboardData, resolveRoleTier } from "./services/dashboard.service";
export {
  computeDashboardMetrics,
  createSampleDashboardPayload,
  resolveDateWindow,
  DEFAULT_SCHEDULE_RISK_THRESHOLD_PP,
} from "./services/dashboard-metrics.service";

export type {
  DashboardPayload,
  DashboardComputedMetrics,
  DashboardFiltersState,
  DashboardKpiKey,
  DashboardRoleTier,
  DateRangePreset,
  DateRangeWindow,
  KpiCardMetric,
  AttentionItem,
  ProjectHealthRow,
  TeamWorkloadRow,
  AttendanceOverviewData,
  WorkLogOverviewData,
  TrendPoint,
} from "./types/dashboard.types";
