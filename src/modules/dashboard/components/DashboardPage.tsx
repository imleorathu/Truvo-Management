"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useDashboard } from "../hooks/useDashboard";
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
import type { DashboardPayload } from "../types/dashboard.types";

const DashboardTrendChart = dynamic(
  () => import("./DashboardTrendChart").then((m) => m.DashboardTrendChart),
  {
    loading: () => (
      <div
        className="h-[310px] animate-pulse rounded-[14px] border border-line bg-surface p-5"
        aria-busy="true"
        aria-label="Loading trend chart"
      >
        <div className="h-4 w-40 rounded bg-surface-muted" />
        <div className="mt-6 h-52 w-full rounded-[10px] bg-surface-muted/60" />
      </div>
    ),
  }
);

export function DashboardPage({ initialData }: { initialData: DashboardPayload }) {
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

  const projectMap = useMemo(
    () => Object.fromEntries(payload.projects.map((p) => [p.id, p.title])),
    [payload.projects]
  );
  const memberMap = useMemo(
    () => Object.fromEntries(payload.members.map((m) => [m.user_id, m.full_name])),
    [payload.members]
  );

  const isTeamMemberOnly = payload.roleTier === "team_member";

  return (
    <div className="space-y-5">
      {/* 1. Header & Controls */}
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

      {/* 2. Unified Selectable KPI Strip */}
      <DashboardKpiStrip
        kpis={metrics.kpis}
        selectedKey={filters.selectedKpi}
        onSelect={setSelectedKpi}
      />

      {/* Empty Workspace Banner (with opt-in SAMPLE preview) */}
      {metrics.isEmptyWorkspace && !showSample && (
        <DashboardEmptyState onPreviewSample={() => setShowSample(true)} />
      )}

      {/* 3. Primary Monitor Grid: Attention Center (7) + Project Health (5) */}
      <section
        aria-label="Operational attention and project health"
        className="grid gap-4 lg:grid-cols-12"
      >
        <div className="lg:col-span-7">
          <AttentionCenter
            items={metrics.attentionItems}
            isEmptyWorkspace={metrics.isEmptyWorkspace}
          />
        </div>
        <div className="lg:col-span-5">
          <ProjectHealthPanel
            projects={metrics.projectHealth}
            activeTab={filters.projectTab}
            onTabChange={setProjectTab}
          />
        </div>
      </section>

      {/* 4. Closer Look & Action: Task Monitoring (6) + Interactive Trend Chart (6) */}
      <section
        aria-label="Tasks and operational trend"
        className="grid gap-4 lg:grid-cols-12"
      >
        <div className="lg:col-span-6">
          <TaskMonitoringPanel
            buckets={metrics.filteredTasks}
            activeTab={filters.taskTab}
            onTabChange={setTaskTab}
            projectMap={projectMap}
            memberMap={memberMap}
            isSample={payload.isSample}
          />
        </div>
        <div className="lg:col-span-6">
          <DashboardTrendChart
            title={metrics.trend.title}
            unit={metrics.trend.unit}
            totalCurrent={metrics.trend.totalCurrent}
            totalPrevious={metrics.trend.totalPrevious}
            points={metrics.trend.points}
            windowInfo={metrics.window}
          />
        </div>
      </section>

      {/* 5. Breakdown Row: 1 col -> 2 cols (lg) -> 4 cols (ultrawide >=1800px / 112.5rem) */}
      <section
        aria-label="Workload, attendance, work logs, and activity"
        className={
          isTeamMemberOnly
            ? "grid gap-4 lg:grid-cols-3"
            : "grid gap-4 lg:grid-cols-2 3xl:grid-cols-4"
        }
      >
        {!isTeamMemberOnly && <TeamWorkloadPanel rows={metrics.workload} />}
        <AttendanceOverview data={metrics.attendance} />
        <WorkLogOverview data={metrics.workLogs} />
        <RecentActivityPanel
          activities={metrics.activities}
          deadlines={metrics.upcomingDeadlines}
        />
      </section>
    </div>
  );
}
