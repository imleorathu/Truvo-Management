import {
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  parseISO,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns";
import type {
  AttendanceCellState,
  AttentionItem,
  DashboardComputedMetrics,
  DashboardFiltersState,
  DashboardKpiKey,
  DashboardPayload,
  DateRangePreset,
  DateRangeWindow,
  KpiCardMetric,
  ProjectHealthRow,
  TaskMonitorTab,
  TeamWorkloadRow,
  TrendPoint,
} from "../types/dashboard.types";

/** Configurable project schedule-risk threshold (percentage points behind elapsed schedule). */
export const DEFAULT_SCHEDULE_RISK_THRESHOLD_PP = 15;
export const MIN_TASKS_FOR_RISK_EVALUATION = 2;
export const SMALL_COMPARISON_BASE = 5;

const ACTIVE_PROJECT_STATUSES = new Set([
  "planning",
  "active",
  "in_progress",
  "in_review",
  "on_hold",
]);

function toIso(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function safeParseIso(iso: string): Date {
  const parsed = parseISO(iso);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function resolveDateWindow(
  preset: DateRangePreset,
  todayIso: string,
  customStart?: string,
  customEnd?: string
): DateRangeWindow {
  const today = safeParseIso(todayIso);

  if (preset === "today") {
    const yesterday = subDays(today, 1);
    return {
      preset,
      startIso: todayIso,
      endIso: todayIso,
      prevStartIso: toIso(yesterday),
      prevEndIso: toIso(yesterday),
      dayCount: 1,
      isPartial: true,
      label: "Today",
      baselineLabel: "yesterday",
    };
  }

  if (preset === "yesterday") {
    const y = subDays(today, 1);
    const prev = subDays(today, 2);
    return {
      preset,
      startIso: toIso(y),
      endIso: toIso(y),
      prevStartIso: toIso(prev),
      prevEndIso: toIso(prev),
      dayCount: 1,
      isPartial: false,
      label: "Yesterday",
      baselineLabel: "prior day",
    };
  }

  if (preset === "last_7_days") {
    const start = subDays(today, 6);
    const prevEnd = subDays(start, 1);
    const prevStart = subDays(prevEnd, 6);
    return {
      preset,
      startIso: toIso(start),
      endIso: todayIso,
      prevStartIso: toIso(prevStart),
      prevEndIso: toIso(prevEnd),
      dayCount: 7,
      isPartial: false,
      label: "Last 7 days",
      baselineLabel: "prior 7d",
    };
  }

  if (preset === "last_30_days") {
    const start = subDays(today, 29);
    const prevEnd = subDays(start, 1);
    const prevStart = subDays(prevEnd, 29);
    return {
      preset,
      startIso: toIso(start),
      endIso: todayIso,
      prevStartIso: toIso(prevStart),
      prevEndIso: toIso(prevEnd),
      dayCount: 30,
      isPartial: false,
      label: "Last 30 days",
      baselineLabel: "prior 30d",
    };
  }

  if (preset === "last_90_days") {
    const start = subDays(today, 89);
    const prevEnd = subDays(start, 1);
    const prevStart = subDays(prevEnd, 89);
    return {
      preset,
      startIso: toIso(start),
      endIso: todayIso,
      prevStartIso: toIso(prevStart),
      prevEndIso: toIso(prevEnd),
      dayCount: 90,
      isPartial: false,
      label: "Last 90 days",
      baselineLabel: "prior 90d",
    };
  }

  if (preset === "this_year") {
    const start = new Date(today.getFullYear(), 0, 1);
    const elapsedDays = Math.max(1, differenceInCalendarDays(today, start) + 1);
    const prevStart = new Date(today.getFullYear() - 1, 0, 1);
    const prevEnd = new Date(prevStart.getTime() + (elapsedDays - 1) * 86400000);
    return {
      preset,
      startIso: toIso(start),
      endIso: todayIso,
      prevStartIso: toIso(prevStart),
      prevEndIso: toIso(prevEnd),
      dayCount: elapsedDays,
      isPartial: true,
      label: `Year ${today.getFullYear()}`,
      baselineLabel: `YTD ${today.getFullYear() - 1}`,
    };
  }

  if (preset === "this_month") {
    const start = startOfMonth(today);
    const elapsedDays = Math.max(1, differenceInCalendarDays(today, start) + 1);
    const prevStart = startOfMonth(subMonths(today, 1));
    const prevEnd = subDays(
      new Date(prevStart.getTime() + (elapsedDays - 1) * 86400000),
      0
    );
    const isFullMonth = toIso(endOfMonth(today)) === todayIso;
    return {
      preset,
      startIso: toIso(start),
      endIso: todayIso,
      prevStartIso: toIso(prevStart),
      prevEndIso: toIso(prevEnd),
      dayCount: elapsedDays,
      isPartial: !isFullMonth,
      label: format(today, "MMM yyyy"),
      baselineLabel: format(prevStart, "MMM"),
    };
  }

  if (preset === "last_month") {
    const lastMonthRef = subMonths(today, 1);
    const start = startOfMonth(lastMonthRef);
    const end = endOfMonth(lastMonthRef);
    const prevRef = subMonths(today, 2);
    const prevStart = startOfMonth(prevRef);
    const prevEnd = endOfMonth(prevRef);
    return {
      preset,
      startIso: toIso(start),
      endIso: toIso(end),
      prevStartIso: toIso(prevStart),
      prevEndIso: toIso(prevEnd),
      dayCount: differenceInCalendarDays(end, start) + 1,
      isPartial: false,
      label: format(start, "MMM yyyy"),
      baselineLabel: format(prevStart, "MMM"),
    };
  }

  // Custom range
  const start = customStart ? safeParseIso(customStart) : subDays(today, 6);
  const end = customEnd ? safeParseIso(customEnd) : today;
  const orderedStart = start <= end ? start : end;
  const orderedEnd = start <= end ? end : start;
  const dayCount = Math.max(1, differenceInCalendarDays(orderedEnd, orderedStart) + 1);
  const prevEnd = subDays(orderedStart, 1);
  const prevStart = subDays(prevEnd, dayCount - 1);

  return {
    preset: "custom",
    startIso: toIso(orderedStart),
    endIso: toIso(orderedEnd),
    prevStartIso: toIso(prevStart),
    prevEndIso: toIso(prevEnd),
    dayCount,
    isPartial: toIso(orderedEnd) >= todayIso,
    label: `${format(orderedStart, "dd MMM")} – ${format(orderedEnd, "dd MMM")}`,
    baselineLabel: `prior ${dayCount}d`,
  };
}

function inIsoRange(iso: string | null | undefined, start: string, end: string): boolean {
  if (!iso) return false;
  const day = iso.slice(0, 10);
  return day >= start && day <= end;
}

function formatHonestBaseline(
  current: number,
  previous: number,
  baselineLabel: string,
  isPartial: boolean,
  unit = ""
): string {
  if (isPartial) {
    return `${previous}${unit} ${baselineLabel}`;
  }
  if (previous < SMALL_COMPARISON_BASE) {
    if (previous === 0 && current === 0) return `0 ${baselineLabel}`;
    return `${previous}${unit} ${baselineLabel}`;
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  const arrow = pct > 0 ? "▲" : pct < 0 ? "▼" : "·";
  return `${arrow} ${Math.abs(pct)}% vs ${baselineLabel}`;
}

export function computeDashboardMetrics(
  data: DashboardPayload,
  filters: DashboardFiltersState,
  riskThresholdPp = DEFAULT_SCHEDULE_RISK_THRESHOLD_PP
): DashboardComputedMetrics {
  const window = resolveDateWindow(
    filters.preset,
    data.todayIso,
    filters.customStart,
    filters.customEnd
  );

  const clientMap = Object.fromEntries(data.clients.map((c) => [c.id, c.name]));
  const memberMap = Object.fromEntries(data.members.map((m) => [m.user_id, m]));
  const projectMap = Object.fromEntries(data.projects.map((p) => [p.id, p]));

  const getTaskAssigneeIds = (t: DashboardPayload["tasks"][number]): string[] => {
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const id of t.assignee_ids ?? []) {
      if (id && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    if (t.assignee_id && !seen.has(t.assignee_id)) {
      seen.add(t.assignee_id);
      ids.push(t.assignee_id);
    }
    return ids;
  };

  const formatTaskOwners = (t: DashboardPayload["tasks"][number]): string => {
    const ids = getTaskAssigneeIds(t);
    if (ids.length === 0) return "Unassigned";
    const names = ids.map((id) => memberMap[id]?.full_name ?? "Assigned");
    return names.length <= 2
      ? names.join(", ")
      : `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
  };

  // Apply interactive team/project filters cleanly
  const projects = data.projects.filter((p) => {
    if (filters.projectId !== "all" && p.id !== filters.projectId) return false;
    if (filters.memberId !== "all") {
      const hasTask = data.tasks.some(
        (t) =>
          t.project_id === p.id &&
          getTaskAssigneeIds(t).includes(filters.memberId)
      );
      if (p.manager_id !== filters.memberId && !hasTask) return false;
    }
    return true;
  });
  const allowedProjectIds = new Set(projects.map((p) => p.id));

  const tasks = data.tasks.filter((t) => {
    if (filters.projectId !== "all" && t.project_id !== filters.projectId) {
      return false;
    }
    if (
      filters.memberId !== "all" &&
      !getTaskAssigneeIds(t).includes(filters.memberId)
    ) {
      return false;
    }
    if (filters.projectId === "all" && filters.memberId !== "all") {
      return true;
    }
    return allowedProjectIds.size === 0 || allowedProjectIds.has(t.project_id);
  });

  const members =
    filters.memberId !== "all"
      ? data.members.filter((m) => m.user_id === filters.memberId)
      : data.members;

  const attendance = data.attendance.filter((a) =>
    filters.memberId !== "all" ? a.user_id === filters.memberId : true
  );

  const workLogs = data.workLogs.filter((w) => {
    if (filters.memberId !== "all" && w.user_id !== filters.memberId) return false;
    if (filters.projectId !== "all" && w.project_id !== filters.projectId) return false;
    return true;
  });

  const approvals = data.approvals.filter((a) =>
    filters.projectId !== "all" ? a.project_id === filters.projectId : true
  );

  const todayIso = data.todayIso;

  // ---------------------------------------------------------------------------
  // 1. Project Health & Schedule Risk Calculation
  // ---------------------------------------------------------------------------
  const projectHealth: ProjectHealthRow[] = projects.map((p) => {
    const pTasks = data.tasks.filter((t) => t.project_id === p.id);
    const totalTasks = pTasks.length;
    const completedTasks = pTasks.filter((t) => t.status === "completed").length;
    const completionPct =
      totalTasks > 0
        ? Math.round((completedTasks / totalTasks) * 100)
        : p.status === "completed"
        ? 100
        : 0;

    const pMilestones = data.milestones.filter((m) => m.project_id === p.id);
    const milestonesDone = pMilestones.filter((m) => m.status === "completed").length;

    const teamSet = new Set<string>();
    if (p.manager_id) teamSet.add(p.manager_id);
    pTasks.forEach((t) => {
      for (const uid of getTaskAssigneeIds(t)) {
        teamSet.add(uid);
      }
    });

    let expectedPct: number | null = null;
    let scheduleGapPp: number | null = null;
    let isAtRisk = false;
    let riskReason: string | null = null;

    const isOpen = ACTIVE_PROJECT_STATUSES.has(p.status);
    if (isOpen && p.due_date) {
      if (p.due_date < todayIso) {
        isAtRisk = true;
        riskReason = "Past due";
        expectedPct = 100;
        scheduleGapPp = 100 - completionPct;
      } else if (p.start_date && totalTasks >= MIN_TASKS_FOR_RISK_EVALUATION) {
        const start = safeParseIso(p.start_date);
        const end = safeParseIso(p.due_date);
        const totalDuration = differenceInCalendarDays(end, start);
        if (totalDuration > 0) {
          const elapsed = Math.max(
            0,
            Math.min(totalDuration, differenceInCalendarDays(safeParseIso(todayIso), start))
          );
          expectedPct = Math.round((elapsed / totalDuration) * 100);
          scheduleGapPp = expectedPct - completionPct;
          if (scheduleGapPp > riskThresholdPp) {
            isAtRisk = true;
            riskReason = `${scheduleGapPp}pp behind`;
          }
        }
      }
    }

    return {
      id: p.id,
      title: p.title,
      clientName: p.client_id ? clientMap[p.client_id] ?? "Client" : "Internal",
      managerName: p.manager_id
        ? memberMap[p.manager_id]?.full_name ?? "Unassigned"
        : "Unassigned",
      teamCount: teamSet.size,
      status: p.status,
      dueDate: p.due_date,
      totalTasks,
      completedTasks,
      completionPct,
      expectedPct,
      scheduleGapPp,
      isAtRisk,
      riskReason,
      milestonesDone,
      milestonesTotal: pMilestones.length,
    };
  });

  // Sort at-risk first, then nearest due date
  projectHealth.sort((a, b) => {
    if (a.isAtRisk !== b.isAtRisk) return a.isAtRisk ? -1 : 1;
    return (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31");
  });

  // ---------------------------------------------------------------------------
  // 2. Task Buckets
  // ---------------------------------------------------------------------------
  const openTasks = tasks.filter((t) => t.status !== "completed");
  const overdueTasks = openTasks.filter(
    (t) => Boolean(t.due_date) && t.due_date! < todayIso
  );
  const dueTodayTasks = openTasks.filter((t) => t.due_date === todayIso);
  const blockedTasks = openTasks.filter((t) => t.status === "blocked");
  const unassignedTasks = openTasks.filter(
    (t) => getTaskAssigneeIds(t).length === 0
  );
  const inProgressTasks = tasks.filter((t) =>
    ["in_progress", "internal_review", "client_review", "revision"].includes(
      t.status
    )
  );
  const completedTasksInWindow = tasks.filter(
    (t) =>
      t.status === "completed" &&
      inIsoRange(t.updated_at || t.created_at, window.startIso, window.endIso)
  );
  const completedTasksPrevWindow = tasks.filter(
    (t) =>
      t.status === "completed" &&
      inIsoRange(t.updated_at || t.created_at, window.prevStartIso, window.prevEndIso)
  );

  const isCompletedForMember = (
    t: DashboardPayload["tasks"][number],
    userId: string,
  ): boolean => {
    if (Array.isArray(t.completed_assignee_ids)) {
      return t.completed_assignee_ids.includes(userId);
    }
    return t.status === "completed";
  };

  const filteredTasks: Record<TaskMonitorTab, typeof tasks> = {
    my_tasks: tasks.filter(
      (t) =>
        getTaskAssigneeIds(t).includes(data.userId) &&
        !isCompletedForMember(t, data.userId) &&
        t.status !== "cancelled",
    ),
    due_today: dueTodayTasks,
    overdue: overdueTasks,
    in_progress: inProgressTasks,
    blocked: blockedTasks,
    completed: tasks
      .filter((t) => t.status === "completed")
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
  };

  // ---------------------------------------------------------------------------
  // 3. Team Workload (Per-assignee individual completion — never shared task status)
  // ---------------------------------------------------------------------------
  const workload: TeamWorkloadRow[] = members
    .map((m) => {
      const mTasks = tasks.filter(
        (t) =>
          t.status !== "cancelled" &&
          getTaskAssigneeIds(t).includes(m.user_id),
      );
      const assigned = mTasks.filter((t) => !isCompletedForMember(t, m.user_id));
      const completed = mTasks.filter((t) =>
        isCompletedForMember(t, m.user_id),
      ).length;
      const overdue = assigned.filter(
        (t) => Boolean(t.due_date) && t.due_date! < todayIso
      ).length;
      const estimatedOpenHours = assigned.reduce(
        (sum, t) => sum + Number(t.estimated_hours ?? 0),
        0
      );
      const cap = m.weekly_capacity_hours;
      const utilizationPct =
        cap && cap > 0 && estimatedOpenHours > 0
          ? Math.round((estimatedOpenHours / cap) * 100)
          : null;
      const isOverloaded =
        utilizationPct !== null ? utilizationPct > 100 : overdue >= 3;

      return {
        userId: m.user_id,
        fullName: m.full_name,
        avatarUrl: m.avatar_url,
        departmentName: m.department_name,
        assignedTasks: assigned.length,
        completedTasks: completed,
        overdueTasks: overdue,
        estimatedOpenHours: Math.round(estimatedOpenHours * 10) / 10,
        weeklyCapacityHours: cap,
        utilizationPct,
        isOverloaded,
      };
    })
    .sort((a, b) => {
      const totalB = b.assignedTasks + b.completedTasks;
      const totalA = a.assignedTasks + a.completedTasks;
      if (a.isOverloaded !== b.isOverloaded) return a.isOverloaded ? -1 : 1;
      if (b.overdueTasks !== a.overdueTasks) return b.overdueTasks - a.overdueTasks;
      if (totalB !== totalA) return totalB - totalA;
      return a.fullName.localeCompare(b.fullName);
    });

  // ---------------------------------------------------------------------------
  // 4. Attendance Overview & Matrix (Distinct missing-data state!)
  // ---------------------------------------------------------------------------
  const todayAttendance = attendance.filter((a) => a.work_date === todayIso);
  const todayAttendanceByUser = Object.fromEntries(
    todayAttendance.map((a) => [a.user_id, a])
  );
  const onLeaveTodaySet = new Set(
    data.leaves
      .filter((l) => l.start_date <= todayIso && l.end_date >= todayIso)
      .map((l) => l.user_id)
  );

  let presentCount = 0;
  let lateCount = 0;
  let onLeaveCount = 0;
  let absentCount = 0;
  let missingCount = 0;

  for (const m of members) {
    const rec = todayAttendanceByUser[m.user_id];
    if (rec) {
      if (rec.status === "absent") {
        absentCount += 1;
      } else if (rec.status === "on_leave") {
        onLeaveCount += 1;
      } else {
        presentCount += 1;
        if (rec.is_late || rec.status === "late") lateCount += 1;
      }
    } else if (onLeaveTodaySet.has(m.user_id)) {
      onLeaveCount += 1;
    } else {
      missingCount += 1;
    }
  }

  const expectedActiveToday = Math.max(0, members.length - onLeaveCount);
  const attendanceRatePct =
    expectedActiveToday > 0 && todayAttendance.length > 0
      ? Math.round((presentCount / expectedActiveToday) * 100)
      : null;

  // Build 7-day employee × day heatmap ending on window.endIso
  const matrixEnd = safeParseIso(window.endIso);
  const matrixStart = subDays(matrixEnd, 6);
  const matrixDays = eachDayOfInterval({ start: matrixStart, end: matrixEnd }).map(
    (d) => ({ iso: toIso(d), label: format(d, "EEE") })
  );

  const attendanceIndex = new Map<string, typeof attendance[number]>();
  attendance.forEach((a) => attendanceIndex.set(`${a.user_id}:${a.work_date}`, a));

  const matrixRows = members.slice(0, 8).map((m) => ({
    userId: m.user_id,
    fullName: m.full_name,
    cells: matrixDays.map((day) => {
      const rec = attendanceIndex.get(`${m.user_id}:${day.iso}`);
      if (rec) {
        const state: AttendanceCellState =
          rec.status === "absent"
            ? "absent"
            : rec.status === "on_leave"
            ? "on_leave"
            : rec.is_late || rec.status === "late"
            ? "late"
            : rec.status === "half_day"
            ? "half_day"
            : rec.status === "remote"
            ? "remote"
            : "present";
        const hrs = rec.worked_minutes > 0 ? ` · ${(rec.worked_minutes / 60).toFixed(1)}h` : "";
        return {
          iso: day.iso,
          state,
          detail: `${m.full_name} · ${day.iso} · ${state.replaceAll("_", " ")}${hrs}`,
        };
      }
      const onLeave = data.leaves.some(
        (l) =>
          l.user_id === m.user_id &&
          l.start_date <= day.iso &&
          l.end_date >= day.iso
      );
      if (onLeave) {
        return {
          iso: day.iso,
          state: "on_leave" as const,
          detail: `${m.full_name} · ${day.iso} · on leave`,
        };
      }
      return {
        iso: day.iso,
        state: "missing" as const,
        detail: `${m.full_name} · ${day.iso} · no record`,
      };
    }),
  }));

  // ---------------------------------------------------------------------------
  // 5. Work Log Overview (Range-scoped + previous period)
  // ---------------------------------------------------------------------------
  const logsInWindow = workLogs.filter((w) =>
    inIsoRange(w.work_date, window.startIso, window.endIso)
  );
  const logsPrevWindow = workLogs.filter((w) =>
    inIsoRange(w.work_date, window.prevStartIso, window.prevEndIso)
  );

  const totalLogMinutes = logsInWindow.reduce((s, w) => s + w.duration_minutes, 0);
  const prevLogMinutes = logsPrevWindow.reduce((s, w) => s + w.duration_minutes, 0);
  const billableMinutes = logsInWindow
    .filter((w) => w.billable)
    .reduce((s, w) => s + w.duration_minutes, 0);
  const nonBillableMinutes = Math.max(0, totalLogMinutes - billableMinutes);

  const contributorMap = new Map<
    string,
    { userId: string; fullName: string; minutes: number; billableMinutes: number }
  >();
  for (const w of logsInWindow) {
    const prev = contributorMap.get(w.user_id) ?? {
      userId: w.user_id,
      fullName: memberMap[w.user_id]?.full_name ?? "Team member",
      minutes: 0,
      billableMinutes: 0,
    };
    prev.minutes += w.duration_minutes;
    if (w.billable) prev.billableMinutes += w.duration_minutes;
    contributorMap.set(w.user_id, prev);
  }
  const contributors = Array.from(contributorMap.values())
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 6);

  const weeklyLogSeries = matrixDays.map((day) => ({
    iso: day.iso,
    label: day.label,
    minutes: workLogs
      .filter((w) => w.work_date === day.iso)
      .reduce((s, w) => s + w.duration_minutes, 0),
  }));

  // ---------------------------------------------------------------------------
  // 6. Attention Center (Real problems only, deduplicated, action beside problem)
  // ---------------------------------------------------------------------------
  const attentionItems: AttentionItem[] = [];

  for (const t of overdueTasks) {
    attentionItems.push({
      id: `overdue-${t.id}`,
      category: "overdue_task",
      severity: t.priority === "urgent" || t.priority === "high" ? "critical" : "high",
      title: t.title,
      context: projectMap[t.project_id]?.title ?? "Project",
      ownerName: formatTaskOwners(t),
      priority: t.priority,
      dueLabel: t.due_date ?? "Past due",
      statusLabel: "Overdue",
      actionLabel: "Open task",
      actionHref: "/tasks",
      sortRank: t.priority === "urgent" ? 1 : 2,
      sortDate: t.due_date ?? "0000-01-01",
    });
  }

  for (const t of blockedTasks) {
    if (overdueTasks.some((o) => o.id === t.id)) continue;
    attentionItems.push({
      id: `blocked-${t.id}`,
      category: "blocked_task",
      severity: "high",
      title: t.title,
      context: projectMap[t.project_id]?.title ?? "Project",
      ownerName: formatTaskOwners(t),
      priority: t.priority,
      dueLabel: t.due_date ?? "No date",
      statusLabel: "Blocked",
      actionLabel: "Open task",
      actionHref: "/tasks",
      sortRank: 3,
      sortDate: t.due_date ?? "9999-12-31",
    });
  }

  for (const p of projectHealth.filter((x) => x.isAtRisk)) {
    attentionItems.push({
      id: `proj-risk-${p.id}`,
      category: "project_risk",
      severity: p.riskReason === "Past due" ? "critical" : "high",
      title: p.title,
      context: p.clientName,
      ownerName: p.managerName,
      priority: p.riskReason ?? "At risk",
      dueLabel: p.dueDate ?? "No date",
      statusLabel: `${p.completionPct}% done`,
      actionLabel: "View project",
      actionHref: `/projects/${p.id}`,
      sortRank: p.riskReason === "Past due" ? 1 : 3,
      sortDate: p.dueDate ?? "9999-12-31",
    });
  }

  for (const a of approvals.filter((x) =>
    ["pending_internal", "pending_client", "revision_requested"].includes(x.status)
  )) {
    attentionItems.push({
      id: `approval-${a.id}`,
      category: "pending_review",
      severity: a.status === "revision_requested" ? "high" : "medium",
      title: a.title,
      context: a.project_id ? projectMap[a.project_id]?.title ?? "Review" : "Creative review",
      ownerName: "Review queue",
      priority: a.status === "revision_requested" ? "Revision" : "Pending",
      dueLabel: format(parseISO(a.created_at), "dd MMM"),
      statusLabel: a.status.replaceAll("_", " "),
      actionLabel: "Review work",
      actionHref: "/approvals",
      sortRank: 4,
      sortDate: a.created_at.slice(0, 10),
    });
  }

  for (const t of unassignedTasks.slice(0, 5)) {
    if (overdueTasks.some((o) => o.id === t.id) || blockedTasks.some((b) => b.id === t.id)) {
      continue;
    }
    attentionItems.push({
      id: `unassigned-${t.id}`,
      category: "unassigned_task",
      severity: "medium",
      title: t.title,
      context: projectMap[t.project_id]?.title ?? "Project",
      ownerName: "Unassigned",
      priority: t.priority,
      dueLabel: t.due_date ?? "No date",
      statusLabel: "Unassigned",
      actionLabel: "Assign",
      actionHref: "/tasks",
      sortRank: 5,
      sortDate: t.due_date ?? "9999-12-31",
    });
  }

  for (const att of attendance.filter(
    (x) =>
      x.approval_status === "pending_correction" ||
      (x.work_date === todayIso && (x.is_late || x.status === "late"))
  )) {
    const mName = memberMap[att.user_id]?.full_name ?? "Team member";
    attentionItems.push({
      id: `att-${att.id}`,
      category: "attendance_exception",
      severity: att.approval_status === "pending_correction" ? "medium" : "medium",
      title:
        att.approval_status === "pending_correction"
          ? `${mName} attendance correction`
          : `${mName} late arrival`,
      context: "Attendance",
      ownerName: mName,
      priority: att.approval_status === "pending_correction" ? "Approval" : "Late",
      dueLabel: att.work_date,
      statusLabel:
        att.approval_status === "pending_correction" ? "Pending" : "Late",
      actionLabel: "Open attendance",
      actionHref: "/attendance",
      sortRank: 5,
      sortDate: att.work_date,
    });
  }

  for (const w of workload.filter((x) => x.isOverloaded)) {
    attentionItems.push({
      id: `overload-${w.userId}`,
      category: "overload",
      severity: "high",
      title: `${w.fullName} over capacity`,
      context: w.departmentName ?? "Team workload",
      ownerName: w.fullName,
      priority:
        w.utilizationPct !== null ? `${w.utilizationPct}% load` : `${w.overdueTasks} overdue`,
      dueLabel: `${w.assignedTasks} tasks`,
      statusLabel: "Overloaded",
      actionLabel: "View workload",
      actionHref: "/workload",
      sortRank: 4,
      sortDate: todayIso,
    });
  }

  attentionItems.sort((a, b) =>
    a.sortRank !== b.sortRank
      ? a.sortRank - b.sortRank
      : a.sortDate.localeCompare(b.sortDate)
  );

  // ---------------------------------------------------------------------------
  // 7. Interactive Trend Series (Current vs Previous Period, synced to selected KPI)
  // ---------------------------------------------------------------------------
  const currentDays = eachDayOfInterval({
    start: safeParseIso(window.startIso),
    end: safeParseIso(window.endIso),
  });
  const prevStartDate = safeParseIso(window.prevStartIso);

  const dayCountForSeries = currentDays.length;
  // For single-day presets (Today / Yesterday), plot trailing 7-day cadence ending on window.endIso so the trend chart stays readable and matches real dates.
  const trendDates =
    dayCountForSeries === 1
      ? eachDayOfInterval({
          start: subDays(safeParseIso(window.endIso), 6),
          end: safeParseIso(window.endIso),
        })
      : currentDays;

  const trendPrevAnchor =
    dayCountForSeries === 1
      ? subDays(trendDates[0], 7)
      : prevStartDate;

  const valueForDate = (metric: DashboardKpiKey, iso: string): number => {
    if (metric === "completed_tasks") {
      return tasks.filter(
        (t) =>
          t.status === "completed" &&
          (t.updated_at || t.created_at).slice(0, 10) === iso
      ).length;
    }
    if (metric === "hours_logged") {
      const mins = workLogs
        .filter((w) => w.work_date === iso)
        .reduce((s, w) => s + w.duration_minutes, 0);
      return Math.round((mins / 60) * 10) / 10;
    }
    if (metric === "attendance_today") {
      return attendance.filter(
        (a) =>
          a.work_date === iso &&
          a.status !== "absent" &&
          a.status !== "on_leave"
      ).length;
    }
    if (metric === "overdue_tasks") {
      return tasks.filter(
        (t) => t.status !== "completed" && t.due_date === iso
      ).length;
    }
    if (metric === "due_today") {
      return tasks.filter((t) => t.due_date === iso).length;
    }
    // active_projects: count tasks created or active milestones by date, or active project count snapshot
    return tasks.filter((t) => t.created_at.slice(0, 10) === iso).length;
  };

  const buildSpark = (metric: DashboardKpiKey): number[] =>
    matrixDays.map((d) => valueForDate(metric, d.iso));

  const selectedMetric = filters.selectedKpi;
  const trendMeta: Record<DashboardKpiKey, { title: string; unit: string }> = {
    active_projects: { title: "Tasks created across active projects", unit: "tasks" },
    overdue_tasks: { title: "Open tasks by due date", unit: "tasks" },
    due_today: { title: "Scheduled task deadlines", unit: "tasks" },
    attendance_today: { title: "Daily team attendance", unit: "present" },
    hours_logged: { title: "Daily hours logged", unit: "h" },
    completed_tasks: { title: "Daily tasks completed", unit: "tasks" },
  };

  const points: TrendPoint[] = trendDates.map((d, idx) => {
    const iso = toIso(d);
    const prevIso = toIso(new Date(trendPrevAnchor.getTime() + idx * 86400000));
    const milestoneOnDay = data.milestones.find(
      (m) => m.due_date === iso && allowedProjectIds.has(m.project_id)
    );
    return {
      iso,
      label: trendDates.length <= 10 ? format(d, "dd MMM") : format(d, "d MMM"),
      current: valueForDate(selectedMetric, iso),
      previous: valueForDate(selectedMetric, prevIso),
      annotation: milestoneOnDay ? milestoneOnDay.title : undefined,
    };
  });

  const totalCurrent =
    Math.round(points.reduce((s, p) => s + p.current, 0) * 10) / 10;
  const totalPrevious =
    Math.round(points.reduce((s, p) => s + p.previous, 0) * 10) / 10;

  // ---------------------------------------------------------------------------
  // 8. Unified 6-KPI Strip
  // ---------------------------------------------------------------------------
  const activeProjectsCount = projects.filter((p) =>
    ACTIVE_PROJECT_STATUSES.has(p.status)
  ).length;
  const atRiskCount = projectHealth.filter((p) => p.isAtRisk).length;
  const hoursLoggedVal = Math.round((totalLogMinutes / 60) * 10) / 10;
  const prevHoursVal = Math.round((prevLogMinutes / 60) * 10) / 10;

  const kpis: KpiCardMetric[] = [
    {
      key: "active_projects",
      label: "Active projects",
      valueDisplay: String(activeProjectsCount),
      rawValue: activeProjectsCount,
      baseline: atRiskCount > 0 ? `${atRiskCount} at risk` : `${projects.length} total`,
      deltaState: atRiskCount > 0 ? "attention" : "neutral",
      tooltip: `${activeProjectsCount} active projects out of ${projects.length} non-archived projects (${atRiskCount} flagged behind schedule or past due).`,
      sparkline: buildSpark("active_projects"),
    },
    {
      key: "overdue_tasks",
      label: "Overdue tasks",
      valueDisplay: String(overdueTasks.length),
      rawValue: overdueTasks.length,
      baseline:
        blockedTasks.length > 0 ? `${blockedTasks.length} blocked` : "on schedule",
      deltaState: overdueTasks.length > 0 ? "attention" : "neutral",
      tooltip: `${overdueTasks.length} incomplete tasks have a due date earlier than ${todayIso}. ${blockedTasks.length} tasks are currently marked blocked.`,
      sparkline: buildSpark("overdue_tasks"),
    },
    {
      key: "due_today",
      label: "Due today",
      valueDisplay: String(dueTodayTasks.length),
      rawValue: dueTodayTasks.length,
      baseline: `${inProgressTasks.length} in progress`,
      deltaState: dueTodayTasks.length > 0 ? "neutral" : "neutral",
      tooltip: `${dueTodayTasks.length} open tasks due on ${todayIso}. ${inProgressTasks.length} tasks are actively in progress or review.`,
      sparkline: buildSpark("due_today"),
    },
    {
      key: "attendance_today",
      label: "Attendance today",
      valueDisplay:
        members.length > 0 ? `${presentCount}/${members.length}` : "—",
      rawValue: presentCount,
      baseline:
        lateCount > 0
          ? `${lateCount} late`
          : attendanceRatePct !== null
          ? `${attendanceRatePct}% present`
          : "no check-ins",
      deltaState: lateCount > 0 ? "attention" : "neutral",
      tooltip: `${presentCount} present (${lateCount} late), ${onLeaveCount} on leave, ${absentCount} absent, ${missingCount} not checked in yet on ${todayIso}.`,
      sparkline: buildSpark("attendance_today"),
    },
    {
      key: "hours_logged",
      label: "Hours logged",
      valueDisplay: `${hoursLoggedVal.toFixed(1)}h`,
      rawValue: hoursLoggedVal,
      baseline: formatHonestBaseline(
        hoursLoggedVal,
        prevHoursVal,
        window.baselineLabel,
        window.isPartial,
        "h"
      ),
      deltaState: "neutral",
      tooltip: `${hoursLoggedVal.toFixed(1)}h logged in ${window.label} (${(
        billableMinutes / 60
      ).toFixed(1)}h billable, ${(nonBillableMinutes / 60).toFixed(
        1
      )}h non-billable) vs ${prevHoursVal.toFixed(1)}h in ${window.baselineLabel}.`,
      sparkline: buildSpark("hours_logged"),
    },
    {
      key: "completed_tasks",
      label: "Completed tasks",
      valueDisplay: String(completedTasksInWindow.length),
      rawValue: completedTasksInWindow.length,
      baseline: formatHonestBaseline(
        completedTasksInWindow.length,
        completedTasksPrevWindow.length,
        window.baselineLabel,
        window.isPartial
      ),
      deltaState: "neutral",
      tooltip: `${completedTasksInWindow.length} tasks completed during ${window.label} compared to ${completedTasksPrevWindow.length} during ${window.baselineLabel}.`,
      sparkline: buildSpark("completed_tasks"),
    },
  ];

  // ---------------------------------------------------------------------------
  // 9. Upcoming Deadlines
  // ---------------------------------------------------------------------------
  const upcomingDeadlines = [
    ...projects
      .filter((p) => p.due_date && p.status !== "completed")
      .map((p) => ({
        id: p.id,
        title: p.title,
        kind: "Project" as const,
        dueIso: p.due_date!,
        href: `/projects/${p.id}`,
        status: p.status,
        isOverdue: p.due_date! < todayIso,
      })),
    ...openTasks
      .filter((t) => Boolean(t.due_date))
      .map((t) => ({
        id: t.id,
        title: t.title,
        kind: "Task" as const,
        dueIso: t.due_date!,
        href: "/tasks",
        status: t.status,
        isOverdue: t.due_date! < todayIso,
      })),
  ]
    .sort((a, b) => a.dueIso.localeCompare(b.dueIso))
    .slice(0, 6);

  const isEmptyWorkspace =
    data.projects.length === 0 &&
    data.tasks.length === 0 &&
    data.attendance.length === 0 &&
    data.workLogs.length === 0;

  return {
    window,
    kpis,
    attentionItems,
    projectHealth,
    filteredTasks,
    workload,
    attendance: {
      present: presentCount,
      late: lateCount,
      onLeave: onLeaveCount,
      absent: absentCount,
      missing: missingCount,
      totalTrackedMembers: members.length,
      attendanceRatePct,
      days: matrixDays,
      rows: matrixRows,
    },
    workLogs: {
      totalMinutes: totalLogMinutes,
      billableMinutes,
      nonBillableMinutes,
      dailySeries: weeklyLogSeries,
      contributors,
    },
    trend: {
      metricKey: selectedMetric,
      title: trendMeta[selectedMetric].title,
      unit: trendMeta[selectedMetric].unit,
      totalCurrent,
      totalPrevious,
      points,
    },
    activities: data.activities.slice(0, 10),
    upcomingDeadlines,
    isEmptyWorkspace,
  };
}

/**
 * Explicit opt-in SAMPLE preview dataset for empty workspaces (always badged SAMPLE,
 * never shown silently). Uses deterministic dates relative to todayIso.
 */
export function createSampleDashboardPayload(
  base: DashboardPayload
): DashboardPayload {
  const today = safeParseIso(base.todayIso);
  const d = (offset: number) => toIso(subDays(today, offset));

  const m1 = base.userId;
  const m2 = "sample-member-2";
  const m3 = "sample-member-3";

  return {
    ...base,
    isSample: true,
    clients: [
      { id: "sample-c1", name: "Ceylon Roasters", status: "active" },
      { id: "sample-c2", name: "Harbour Hotels", status: "active" },
    ],
    departments: [
      { id: "sample-d1", name: "Creative" },
      { id: "sample-d2", name: "Growth" },
    ],
    members: [
      {
        user_id: m1,
        role: base.role,
        full_name: base.userFullName,
        department_id: "sample-d1",
        department_name: "Creative",
        weekly_capacity_hours: 40,
        availability_status: "available",
      },
      {
        user_id: m2,
        role: "member",
        full_name: "Kavindi Perera",
        department_id: "sample-d1",
        department_name: "Creative",
        weekly_capacity_hours: 35,
        availability_status: "busy",
      },
      {
        user_id: m3,
        role: "member",
        full_name: "Nadeesha Silva",
        department_id: "sample-d2",
        department_name: "Growth",
        weekly_capacity_hours: 40,
        availability_status: "available",
      },
    ],
    projects: [
      {
        id: "sample-p1",
        title: "Q4 Launch Reels",
        status: "active",
        priority: "high",
        client_id: "sample-c1",
        manager_id: m1,
        department_id: "sample-d1",
        start_date: d(14),
        due_date: d(-4),
        created_at: `${d(14)}T09:00:00Z`,
      },
      {
        id: "sample-p2",
        title: "Paid Media Retainer",
        status: "active",
        priority: "medium",
        client_id: "sample-c2",
        manager_id: m3,
        department_id: "sample-d2",
        start_date: d(10),
        due_date: d(-14),
        created_at: `${d(10)}T09:00:00Z`,
      },
    ],
    tasks: [
      {
        id: "sample-t1",
        project_id: "sample-p1",
        title: "Cut final 15s hero edit",
        status: "in_progress",
        priority: "urgent",
        assignee_id: m2,
        reviewer_id: m1,
        due_date: d(2),
        estimated_hours: 18,
        created_at: `${d(6)}T09:00:00Z`,
        updated_at: `${d(1)}T14:00:00Z`,
      },
      {
        id: "sample-t2",
        project_id: "sample-p1",
        title: "Color grade sound mix",
        status: "blocked",
        priority: "high",
        assignee_id: m2,
        reviewer_id: m1,
        due_date: d(0),
        estimated_hours: 22,
        created_at: `${d(5)}T10:00:00Z`,
        updated_at: `${d(0)}T08:00:00Z`,
      },
      {
        id: "sample-t3",
        project_id: "sample-p1",
        title: "Export subtitles pack",
        status: "completed",
        priority: "medium",
        assignee_id: m1,
        reviewer_id: null,
        due_date: d(1),
        estimated_hours: 4,
        created_at: `${d(4)}T10:00:00Z`,
        updated_at: `${d(1)}T16:00:00Z`,
      },
      {
        id: "sample-t4",
        project_id: "sample-p2",
        title: "Meta ad set refresh",
        status: "completed",
        priority: "medium",
        assignee_id: m3,
        reviewer_id: m1,
        due_date: d(0),
        estimated_hours: 6,
        created_at: `${d(3)}T11:00:00Z`,
        updated_at: `${d(0)}T11:00:00Z`,
      },
    ],
    approvals: [
      {
        id: "sample-a1",
        title: "Q4 Launch Storyboards v2",
        project_id: "sample-p1",
        status: "pending_client",
        created_at: `${d(1)}T10:00:00Z`,
      },
    ],
    attendance: [
      {
        id: "sample-att-1",
        user_id: m1,
        work_date: d(0),
        clock_in_at: `${d(0)}T03:30:00Z`,
        clock_out_at: null,
        worked_minutes: 0,
        status: "present",
        is_late: false,
        approval_status: "approved",
      },
      {
        id: "sample-att-2",
        user_id: m2,
        work_date: d(0),
        clock_in_at: `${d(0)}T04:05:00Z`,
        clock_out_at: null,
        worked_minutes: 0,
        status: "late",
        is_late: true,
        approval_status: "approved",
      },
      {
        id: "sample-att-3",
        user_id: m1,
        work_date: d(1),
        clock_in_at: `${d(1)}T03:25:00Z`,
        clock_out_at: `${d(1)}T12:05:00Z`,
        worked_minutes: 480,
        status: "present",
        is_late: false,
        approval_status: "approved",
      },
    ],
    leaves: [],
    workLogs: [
      {
        id: "sample-wl-1",
        user_id: m1,
        project_id: "sample-p1",
        task_id: "sample-t3",
        description: "Subtitle timing & export",
        duration_minutes: 210,
        billable: true,
        work_date: d(0),
        approval_status: "approved",
      },
      {
        id: "sample-wl-2",
        user_id: m2,
        project_id: "sample-p1",
        task_id: "sample-t1",
        description: "Hero cut assembly",
        duration_minutes: 330,
        billable: true,
        work_date: d(1),
        approval_status: "approved",
      },
      {
        id: "sample-wl-3",
        user_id: m3,
        project_id: "sample-p2",
        task_id: "sample-t4",
        description: "Weekly ad optimization",
        duration_minutes: 150,
        billable: false,
        work_date: d(2),
        approval_status: "approved",
      },
    ],
    milestones: [
      {
        id: "sample-ms-1",
        project_id: "sample-p1",
        title: "Client sign-off",
        due_date: d(0),
        status: "pending",
      },
    ],
    activities: [
      {
        id: "sample-act-1",
        actor_id: m3,
        actor_name: "Nadeesha Silva",
        action: "task.completed",
        entity_type: "tasks",
        entity_id: "sample-t4",
        summary: "Completed Meta ad set refresh",
        created_at: `${d(0)}T11:00:00Z`,
      },
      {
        id: "sample-act-2",
        actor_id: m1,
        actor_name: base.userFullName,
        action: "attendance.clock_in",
        entity_type: "attendance_records",
        entity_id: "sample-att-1",
        summary: `${base.userFullName} clocked in (present)`,
        created_at: `${d(0)}T03:30:00Z`,
      },
    ],
  };
}
