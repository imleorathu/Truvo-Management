"use client";

import { useMemo, useState } from "react";
import { formatNumberStable } from "@/utils";
import { cn } from "@/utils";
import { ChartCard, TRUVO_CHART_COLORS } from "./ChartCard";
import { AnalyticsAreaChart } from "./AnalyticsAreaChart";
import { AnalyticsBarChart } from "./AnalyticsBarChart";
import { AnalyticsDonutChart, type DonutSlice } from "./AnalyticsDonutChart";
import type {
  DashboardComputedMetrics,
  DashboardPayload,
} from "../../types/dashboard.types";

const PROJECT_STATUS_META: Record<string, { label: string; color: string }> = {
  active: { label: "Active", color: TRUVO_CHART_COLORS.brand },
  in_progress: { label: "In Progress", color: TRUVO_CHART_COLORS.brand },
  planning: { label: "Planning", color: TRUVO_CHART_COLORS.slate },
  in_review: { label: "In Review", color: TRUVO_CHART_COLORS.amber },
  on_hold: { label: "On Hold", color: TRUVO_CHART_COLORS.zinc },
  completed: { label: "Completed", color: TRUVO_CHART_COLORS.emerald },
};

const INVOICE_STATUS_META: Record<string, { label: string; color: string }> = {
  paid: { label: "Paid", color: TRUVO_CHART_COLORS.emerald },
  sent: { label: "Sent", color: TRUVO_CHART_COLORS.slate },
  partially_paid: { label: "Partial", color: TRUVO_CHART_COLORS.amber },
  overdue: { label: "Overdue", color: TRUVO_CHART_COLORS.brand },
  draft: { label: "Draft", color: TRUVO_CHART_COLORS.zinc },
};

export function AnalyticsChartsSection({
  payload,
  metrics,
  showProjectStatus,
  showTeamWorkload,
  showAttendanceHours,
  showClientPerformance,
  showFinanceCharts,
  financePriority,
  isRefreshing,
}: {
  payload: DashboardPayload;
  metrics: DashboardComputedMetrics;
  showProjectStatus: boolean;
  showTeamWorkload: boolean;
  showAttendanceHours: boolean;
  showClientPerformance: boolean;
  showFinanceCharts: boolean;
  financePriority?: boolean;
  isRefreshing: boolean;
}) {
  const [deliveryView, setDeliveryView] = useState<"trend" | "hours">("trend");

  // 1. Primary Trend series (current vs previous period from selected KPI)
  const trendData = useMemo(
    () =>
      metrics.trend.points.map((pt) => ({
        label: pt.label,
        current: pt.current,
        previous: pt.previous,
      })),
    [metrics.trend.points]
  );

  // 1b. Daily Hours Logged series from real workLogs.dailySeries
  const hoursData = useMemo(
    () =>
      metrics.workLogs.dailySeries.map((pt) => ({
        label: pt.label,
        hours: Number((pt.minutes / 60).toFixed(1)),
      })),
    [metrics.workLogs.dailySeries]
  );

  const hasTrendActivity = useMemo(
    () => trendData.some((d) => d.current > 0 || d.previous > 0),
    [trendData]
  );
  const hasHoursActivity = useMemo(
    () => hoursData.some((d) => d.hours > 0),
    [hoursData]
  );

  // 2. Project Status Distribution Donut from real payload.projects
  const projectStatusSlices = useMemo<DonutSlice[]>(() => {
    const counts = new Map<string, number>();
    for (const p of payload.projects) {
      const normalized = p.status === "in_progress" ? "active" : p.status;
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
    return ["active", "planning", "in_review", "on_hold", "completed"]
      .map((key) => ({
        key,
        label: PROJECT_STATUS_META[key]?.label ?? key,
        value: counts.get(key) ?? 0,
        color: PROJECT_STATUS_META[key]?.color ?? TRUVO_CHART_COLORS.zinc,
      }))
      .filter((s) => s.value > 0);
  }, [payload.projects]);

  // 3. Team Workload Stacked Horizontal Bar from real per-assignee metrics.workload
  // Note: m.assignedTasks is already OPEN (non-completed) assignments, so never subtract completedTasks.
  const workloadData = useMemo(
    () =>
      metrics.workload.slice(0, 10).map((m) => ({
        name: m.fullName.length > 14 ? `${m.fullName.slice(0, 13)}…` : m.fullName,
        open: Math.max(0, m.assignedTasks - m.overdueTasks),
        overdue: m.overdueTasks,
        completed: m.completedTasks,
      })),
    [metrics.workload]
  );

  // 4. Client Performance Bar Chart from real payload.clients + payload.projects
  const clientChartData = useMemo(() => {
    if (!payload.clients.length) return [];
    const projCounts = new Map<string, { active: number; completed: number }>();
    for (const p of payload.projects) {
      if (!p.client_id) continue;
      const cur = projCounts.get(p.client_id) ?? { active: 0, completed: 0 };
      if (p.status === "completed") cur.completed += 1;
      else cur.active += 1;
      projCounts.set(p.client_id, cur);
    }
    return payload.clients
      .map((c) => {
        const stats = projCounts.get(c.id) ?? { active: 0, completed: 0 };
        return {
          name: c.name.length > 14 ? `${c.name.slice(0, 13)}…` : c.name,
          active: stats.active,
          completed: stats.completed,
          total: stats.active + stats.completed,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [payload.clients, payload.projects]);

  // 5. Financial Series & Invoice Donut (strictly gated by showFinanceCharts & payload.finance)
  const financeSeries = useMemo(
    () =>
      showFinanceCharts && payload.finance?.financeSeries
        ? payload.finance.financeSeries
        : [],
    [showFinanceCharts, payload.finance]
  );

  const invoiceSlices = useMemo<DonutSlice[]>(() => {
    if (!showFinanceCharts || !payload.finance?.invoiceStatusBreakdown) return [];
    return payload.finance.invoiceStatusBreakdown
      .filter((b) => b.count > 0)
      .map((b) => ({
        key: b.status,
        label: INVOICE_STATUS_META[b.status]?.label ?? b.label,
        value: b.count,
        color: INVOICE_STATUS_META[b.status]?.color ?? TRUVO_CHART_COLORS.zinc,
      }));
  }, [showFinanceCharts, payload.finance]);

  const financeBlock = showFinanceCharts && payload.finance && (
    <div className="grid gap-4 lg:grid-cols-12">
      <ChartCard
        className="lg:col-span-7"
        title="Revenue vs Expenses"
        description="Monthly collected payments compared against recorded operational expenses"
        viewAllHref="/finance"
        viewAllLabel="Finance"
        isLoading={isRefreshing}
        isEmpty={financeSeries.length === 0}
        emptyTitle="No financial trend data yet"
        emptyDescription="Record payments or expenses to visualize agency cashflow over time."
      >
        <AnalyticsAreaChart
          data={financeSeries as unknown as Record<string, unknown>[]}
          xKey="label"
          series={[
            { key: "revenue", label: "Revenue (LKR)", color: TRUVO_CHART_COLORS.emerald },
            { key: "expenses", label: "Expenses (LKR)", color: TRUVO_CHART_COLORS.brand },
          ]}
          valueFormatter={(v) => `LKR ${formatNumberStable(Math.round(v))}`}
        />
      </ChartCard>

      <ChartCard
        className="lg:col-span-5"
        title="Invoice Status Distribution"
        description={`${payload.finance.paidInvoiceCount} paid · ${payload.finance.pendingInvoiceCount} open`}
        viewAllHref="/invoices"
        viewAllLabel="Invoices"
        isLoading={isRefreshing}
        isEmpty={invoiceSlices.length === 0}
        emptyTitle="No invoices issued yet"
        emptyDescription="Create your first client invoice to track payment collection status."
      >
        <AnalyticsDonutChart
          data={invoiceSlices}
          centerValue={
            payload.finance.paidInvoiceCount + payload.finance.pendingInvoiceCount
          }
          centerLabel="Invoices"
          valueFormatter={(v) => `${v} inv`}
        />
      </ChartCard>
    </div>
  );

  return (
    <section className="space-y-4" aria-label="Interactive analytics">
      {financePriority && financeBlock}

      {/* Primary Delivery & Project Status Row */}
      <div className="grid gap-4 lg:grid-cols-12">
        <ChartCard
          className={showProjectStatus ? "lg:col-span-8" : "lg:col-span-12"}
          title={
            deliveryView === "trend"
              ? `${metrics.trend.title} Trend`
              : "Work Hours Logged"
          }
          description={`${metrics.window.label} · ${metrics.window.startIso} to ${metrics.window.endIso}`}
          isLoading={isRefreshing}
          isEmpty={deliveryView === "trend" ? !hasTrendActivity : !hasHoursActivity}
          emptyTitle="No activity in selected date range"
          emptyDescription="Complete tasks, log work hours, or expand the date range to see velocity trends."
          action={
            showAttendanceHours ? (
              <div
                role="tablist"
                aria-label="Chart metric view"
                className="inline-flex rounded-[8px] border border-line bg-surface-muted/60 p-0.5 text-[11px]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={deliveryView === "trend"}
                  onClick={() => setDeliveryView("trend")}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 font-medium transition-colors",
                    deliveryView === "trend"
                      ? "bg-surface text-ink shadow-sm"
                      : "text-muted hover:text-ink"
                  )}
                >
                  Performance
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={deliveryView === "hours"}
                  onClick={() => setDeliveryView("hours")}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 font-medium transition-colors",
                    deliveryView === "hours"
                      ? "bg-surface text-ink shadow-sm"
                      : "text-muted hover:text-ink"
                  )}
                >
                  Work Hours
                </button>
              </div>
            ) : undefined
          }
        >
          {deliveryView === "trend" ? (
            <AnalyticsAreaChart
              data={trendData}
              xKey="label"
              series={[
                { key: "current", label: metrics.window.label, color: TRUVO_CHART_COLORS.brand },
                { key: "previous", label: metrics.window.baselineLabel, color: TRUVO_CHART_COLORS.slate, fillOpacity: 0.1 },
              ]}
            />
          ) : (
            <AnalyticsBarChart
              data={hoursData}
              xKey="label"
              series={[
                { key: "hours", label: "Hours Logged", color: TRUVO_CHART_COLORS.brand },
              ]}
              valueFormatter={(v) => `${v}h`}
            />
          )}
        </ChartCard>

        {showProjectStatus && (
          <ChartCard
            className="lg:col-span-4"
            title="Project Status"
            description="Portfolio breakdown by delivery phase"
            viewAllHref="/projects"
            viewAllLabel="Projects"
            isLoading={isRefreshing}
            isEmpty={projectStatusSlices.length === 0}
            emptyTitle="No active projects"
            emptyDescription="Create a project to see real-time portfolio status distribution."
          >
            <AnalyticsDonutChart
              data={projectStatusSlices}
              centerValue={payload.projects.length}
              centerLabel="Projects"
            />
          </ChartCard>
        )}
      </div>

      {!financePriority && financeBlock}

      {/* Secondary Workload & Client Analytics Row */}
      {(showTeamWorkload || showClientPerformance) && (
        <div className="grid gap-4 lg:grid-cols-12">
          {showTeamWorkload && (
            <ChartCard
              className={showClientPerformance ? "lg:col-span-6" : "lg:col-span-12"}
              title="Team Workload Distribution"
              description="Open, overdue, and completed tasks per member"
              viewAllHref="/workload"
              viewAllLabel="Workload"
              isLoading={isRefreshing}
              isEmpty={workloadData.length === 0}
              emptyTitle="No team workload assigned"
              emptyDescription="Assign tasks to team members to monitor studio capacity."
            >
              <AnalyticsBarChart
                data={workloadData}
                xKey="name"
                layout="vertical"
                series={[
                  { key: "completed", label: "Completed", color: TRUVO_CHART_COLORS.emerald, stackId: "a" },
                  { key: "open", label: "In Progress", color: TRUVO_CHART_COLORS.slate, stackId: "a" },
                  { key: "overdue", label: "Overdue", color: TRUVO_CHART_COLORS.brand, stackId: "a" },
                ]}
              />
            </ChartCard>
          )}

          {showClientPerformance && (
            <ChartCard
              className={showTeamWorkload ? "lg:col-span-6" : "lg:col-span-12"}
              title="Projects by Client"
              description={`${payload.clients.length} total clients · Active vs completed projects`}
              viewAllHref="/clients"
              viewAllLabel="Clients"
              isLoading={isRefreshing}
              isEmpty={clientChartData.length === 0}
              emptyTitle="No client projects yet"
              emptyDescription="Link projects to client accounts to compare client delivery volume."
            >
              <AnalyticsBarChart
                data={clientChartData}
                xKey="name"
                series={[
                  { key: "active", label: "Active", color: TRUVO_CHART_COLORS.brand, stackId: "c" },
                  { key: "completed", label: "Completed", color: TRUVO_CHART_COLORS.emerald, stackId: "c" },
                ]}
              />
            </ChartCard>
          )}
        </div>
      )}
    </section>
  );
}
