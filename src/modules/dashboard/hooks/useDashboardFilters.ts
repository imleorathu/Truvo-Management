"use client";

import { useCallback, useState } from "react";
import type {
  DashboardFiltersState,
  DashboardKpiKey,
  DateRangePreset,
  ProjectFilterTab,
  TaskMonitorTab,
} from "../types/dashboard.types";

export function useDashboardFilters(todayIso: string) {
  const [filters, setFilters] = useState<DashboardFiltersState>({
    preset: "last_7_days",
    customStart: todayIso,
    customEnd: todayIso,
    memberId: "all",
    projectId: "all",
    selectedKpi: "completed_tasks",
    projectTab: "all",
    taskTab: "overdue",
  });

  const setPreset = useCallback((preset: DateRangePreset) => {
    setFilters((prev) => ({ ...prev, preset }));
  }, []);

  const applyCustomRange = useCallback((startIso: string, endIso: string) => {
    setFilters((prev) => ({
      ...prev,
      preset: "custom",
      customStart: startIso,
      customEnd: endIso,
    }));
  }, []);

  const setMemberId = useCallback((memberId: string) => {
    setFilters((prev) => ({ ...prev, memberId }));
  }, []);

  const setProjectId = useCallback((projectId: string) => {
    setFilters((prev) => ({ ...prev, projectId }));
  }, []);

  const setSelectedKpi = useCallback((selectedKpi: DashboardKpiKey) => {
    setFilters((prev) => ({ ...prev, selectedKpi }));
  }, []);

  const setProjectTab = useCallback((projectTab: ProjectFilterTab) => {
    setFilters((prev) => ({ ...prev, projectTab }));
  }, []);

  const setTaskTab = useCallback((taskTab: TaskMonitorTab) => {
    setFilters((prev) => ({ ...prev, taskTab }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      preset: "last_7_days",
      memberId: "all",
      projectId: "all",
    }));
  }, []);

  return {
    filters,
    setPreset,
    applyCustomRange,
    setMemberId,
    setProjectId,
    setSelectedKpi,
    setProjectTab,
    setTaskTab,
    resetFilters,
  };
}
