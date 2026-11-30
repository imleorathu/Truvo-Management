"use client";

import { useMemo } from "react";
import { computeDashboardMetrics } from "../services/dashboard-metrics.service";
import type {
  DashboardComputedMetrics,
  DashboardFiltersState,
  DashboardPayload,
} from "../types/dashboard.types";

export function useDashboardMetrics(
  payload: DashboardPayload,
  filters: DashboardFiltersState
): DashboardComputedMetrics {
  return useMemo(
    () => computeDashboardMetrics(payload, filters),
    [payload, filters]
  );
}
