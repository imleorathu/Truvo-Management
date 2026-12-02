"use client";

import { StatCard } from "@/components/stat-card";
import { useMemo } from "react";
import dynamic from "next/dynamic";
import {
  hasPermission,
  resolveDashboardPreset,
  resolvePermissionsForRoles,
} from "@/lib/rbac/permissions";
import { useDashboard } from "../hooks/useDashboard";
import {
  DASHBOARD_WIDGET_REGISTRY,
  ROLE_DASHBOARD_LAYOUTS,
  type DashboardWidgetId,
} from "../config/widget-registry";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardKpiStrip } from "./DashboardKpiStrip";
import { AttentionCenter } from "./AttentionCenter";
import { ProjectHealthPanel } from "./ProjectHealthPanel";
import { TaskMonitoringPanel } from "./TaskMonitoringPanel";
import { TeamWorkloadPanel } from "./TeamWorkloadPanel";
import { AttendanceOverview } from "./AttendanceOverview";
import { WorkLogOverview } from "./WorkLogOverview";
import { RecentActivityPanel } from "./RecentActivityPanel";
import { DashboardEmptyState } from "./DashboardEmptyState";
import { FinanceSummaryWidget } from "./FinanceSummaryWidget";
import { MyWorkSummaryWidget } from "./MyWorkSummaryWidget";
import { LeaveSummaryWidget } from "./LeaveSummaryWidget";
import { ClientPortfolioWidget } from "./ClientPortfolioWidget";
import { DashboardDataTable } from "./DashboardDataTable";
import type { DashboardPayload } from "../types/dashboard.types";

const AnalyticsChartsSection = dynamic(
  () =>
    import("./charts/AnalyticsChartsSection").then(
      (m) => m.AnalyticsChartsSection,
    ),
  {
    loading: () => (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading analytics charts"
        className="grid gap-4 lg:grid-cols-12"
      >
        <div className="h-[310px] animate-pulse rounded-[14px] border border-line bg-surface p-5 lg:col-span-8">
          <div className="h-4 w-48 rounded bg-surface-muted" />
          <div className="mt-6 h-52 w-full rounded-[10px] bg-surface-muted/60" />
        </div>
        <div className="h-[310px] animate-pulse rounded-[14px] border border-line bg-surface p-5 lg:col-span-4">
          <div className="h-4 w-36 rounded bg-surface-muted" />
          <div className="mt-6 h-52 w-full rounded-[10px] bg-surface-muted/60" />
        </div>
      </div>
    ),
  },
);

/**
 * ONE reusable Role-Based Dashboard Engine.
 * Evaluates server-resolved permissions against DASHBOARD_WIDGET_REGISTRY and
 * ROLE_DASHBOARD_LAYOUTS so every role shares one layout without duplicated pages.
 */
export function RoleBasedDashboard({
  initialData,
}: {
  initialData: DashboardPayload;
}) {
  const {
    payload,
    metrics,
    isRefreshing,
    refresh,
    showSample,
    setShowSample,
    filters,
    setPreset,
    applyCustomRange,
    setMemberId,
    setProjectId,
    setSelectedKpi,
    setProjectTab,
    setTaskTab,
    resetFilters,
  } = useDashboard(initialData);

  const permissions = useMemo(
    () =>
      payload.permissions && payload.permissions.length > 0
        ? payload.permissions
        : resolvePermissionsForRoles([payload.role]),
    [payload.permissions, payload.role],
  );

  const presetKey = useMemo(
    () =>
      payload.dashboardPreset ??
      resolveDashboardPreset(permissions, payload.role),
    [payload.dashboardPreset, permissions, payload.role],
  );

  const authorizedWidgets = useMemo(() => {
    const layout =
      ROLE_DASHBOARD_LAYOUTS[presetKey] ?? ROLE_DASHBOARD_LAYOUTS.team_member;
    return layout.filter((id) => {
      const def = DASHBOARD_WIDGET_REGISTRY[id];
      return def ? hasPermission(permissions, def.permission) : false;
    });
  }, [presetKey, permissions]);

  const enabledSet = useMemo(
    () => new Set<DashboardWidgetId>(authorizedWidgets),
    [authorizedWidgets],
  );

  const projectMap = useMemo(
    () => Object.fromEntries(payload.projects.map((p) => [p.id, p.title])),
    [payload.projects],
  );
  const memberMap = useMemo(
    () =>
      Object.fromEntries(payload.members.map((m) => [m.user_id, m.full_name])),
    [payload.members],
  );

  const showFinanceFirst =
    presetKey === "finance_manager" && enabledSet.has("financeSummary");
  const showFinanceSecondary =
    presetKey !== "finance_manager" && enabledSet.has("financeSummary");

  const breakdownWidgets = (
    [
      "teamWorkload",
      "attendanceOverview",
      "workLogOverview",
      "recentActivity",
    ] as const
  ).filter((id) => enabledSet.has(id));

  return (
    <div className="space-y-5">
      {/* 1. Shared Header & Controls */}
      <DashboardHeader
        userFullName={payload.userFullName}
        organizationName={payload.organizationName}
        role={payload.role}
        roleTier={payload.roleTier}
        todayIso={payload.todayIso}
        fetchedAt={payload.fetchedAt}
        isRefreshing={isRefreshing}
        isSample={payload.isSample}
        filters={filters}
        windowInfo={metrics.window}
        members={payload.members}
        projects={payload.projects}
        onRefresh={refresh}
        onPresetChange={setPreset}
        onApplyCustomRange={applyCustomRange}
        onMemberChange={setMemberId}
        onProjectChange={setProjectId}
        onReset={resetFilters}
        onExitSample={() => setShowSample(false)}
      />
      {payload.role === "owner" && payload.organizationSummary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries({
            "Organization users": payload.organizationSummary.totalUsers,
            "All projects": payload.organizationSummary.totalProjects,
            "Completed projects": payload.organizationSummary.completedProjects,
            "All clients": payload.organizationSummary.totalClients,
            "All tasks": payload.organizationSummary.totalTasks,
            "Pending tasks": payload.organizationSummary.pendingTasks,
          }).map(([label, value]) => (
            <StatCard key={label} label={label} value={value} />
          ))}
        </div>
      )}


      {/* 2. Unified Selectable KPI Strip */}
      <DashboardKpiStrip
        kpis={metrics.kpis}
        selectedKey={filters.selectedKpi}
        onSelect={setSelectedKpi}
      />

      {/* Empty Workspace Banner */}
      {metrics.isEmptyWorkspace && !showSample && (
        <DashboardEmptyState onPreviewSample={() => setShowSample(true)} />
      )}

      {/* 3A. Studio Admin Interactive Analytics Charts (Lazy-loaded, Permission-Scoped) */}
      <AnalyticsChartsSection
        payload={payload}
        metrics={metrics}
        showProjectStatus={enabledSet.has("projectHealth")}
        showTeamWorkload={enabledSet.has("teamWorkload")}
        showAttendanceHours={
          enabledSet.has("workLogOverview") ||
          enabledSet.has("attendanceOverview")
        }
        showClientPerformance={
          hasPermission(permissions, "clients.view") &&
          payload.clients.length > 0
        }
        showFinanceCharts={enabledSet.has("financeSummary")}
        financePriority={showFinanceFirst}
        isRefreshing={isRefreshing}
      />

      {/* 3B. Financial Head Priority Business & Finance Summary */}
      {showFinanceFirst && <FinanceSummaryWidget finance={payload.finance} />}

      {/* 3B. Personal My Works & Assigned Tasks (Visible to ALL internal roles, strictly scoped to logged-in user) */}
      {enabledSet.has("myWorkSummary") && (
        <section aria-label="My assigned tasks">
          <MyWorkSummaryWidget
            tasks={payload.myTasks ?? []}
            projectMap={projectMap}
            members={payload.members}
            todayIso={payload.todayIso}
          />
        </section>
      )}

      {/* 3C. Primary Monitor Grid (Client Portfolio / Attention + Project Health) */}
      {(enabledSet.has("clientPortfolio") ||
        enabledSet.has("attentionCenter") ||
        enabledSet.has("projectHealth")) && (
        <section
          aria-label="Primary operational overview"
          className="grid gap-4 lg:grid-cols-12"
        >
          {enabledSet.has("clientPortfolio") ? (
            <div
              className={
                enabledSet.has("projectHealth")
                  ? "lg:col-span-7"
                  : "lg:col-span-12"
              }
            >
              <ClientPortfolioWidget
                clients={payload.clients}
                projects={payload.projects}
              />
            </div>
          ) : enabledSet.has("attentionCenter") ? (
            <div
              className={
                enabledSet.has("projectHealth")
                  ? "lg:col-span-7"
                  : "lg:col-span-12"
              }
            >
              <AttentionCenter
                items={metrics.attentionItems}
                isEmptyWorkspace={metrics.isEmptyWorkspace}
              />
            </div>
          ) : null}

          {enabledSet.has("projectHealth") && (
            <div
              className={
                enabledSet.has("clientPortfolio") ||
                enabledSet.has("attentionCenter")
                  ? "lg:col-span-5"
                  : "lg:col-span-12"
              }
            >
              <ProjectHealthPanel
                projects={metrics.projectHealth}
                activeTab={filters.projectTab}
                onTabChange={setProjectTab}
              />
            </div>
          )}
        </section>
      )}

      {/* 3C. Department Manager Leave Requests Widget */}
      {enabledSet.has("leaveRequests") && (
        <LeaveSummaryWidget leaves={payload.leaves} memberMap={memberMap} />
      )}

      {/* 4. Closer Look & Action: Task Monitoring + Interactive Studio Admin Data Table */}
      {enabledSet.has("taskMonitoring") && (
        <section aria-label="Tasks monitoring">
          <TaskMonitoringPanel
            buckets={metrics.filteredTasks}
            activeTab={filters.taskTab}
            onTabChange={setTaskTab}
            projectMap={projectMap}
            memberMap={memberMap}
            members={payload.members}
            isSample={payload.isSample}
          />
        </section>
      )}

      {/* 4B. Studio Admin Interactive Projects, Tasks, Deadlines & Team Data Table */}
      <DashboardDataTable
        payload={payload}
        metrics={metrics}
        showTeamTab={enabledSet.has("teamWorkload")}
      />

      {/* 5. Owner Business & Finance Overview */}
      {showFinanceSecondary && (
        <FinanceSummaryWidget finance={payload.finance} />
      )}

      {/* 6. Balanced Breakdown Row (Zero Blank Gaps) */}
      {breakdownWidgets.length > 0 && (
        <section
          aria-label="Workload, attendance, work logs, and activity"
          className={
            breakdownWidgets.length <= 3
              ? "grid gap-4 lg:grid-cols-3"
              : "grid gap-4 lg:grid-cols-2 3xl:grid-cols-4"
          }
        >
          {enabledSet.has("teamWorkload") && (
            <TeamWorkloadPanel rows={metrics.workload} />
          )}
          {enabledSet.has("attendanceOverview") && (
            <AttendanceOverview data={metrics.attendance} />
          )}
          {enabledSet.has("workLogOverview") && (
            <WorkLogOverview data={metrics.workLogs} />
          )}
          {enabledSet.has("recentActivity") && (
            <RecentActivityPanel
              activities={metrics.activities}
              deadlines={metrics.upcomingDeadlines}
            />
          )}
        </section>
      )}
    </div>
  );
}
