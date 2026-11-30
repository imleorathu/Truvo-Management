"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSampleDashboardPayload } from "../services/dashboard-metrics.service";
import { useDashboardFilters } from "./useDashboardFilters";
import { useDashboardMetrics } from "./useDashboardMetrics";
import type { DashboardPayload } from "../types/dashboard.types";

export function useDashboard(initialData: DashboardPayload) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [showSample, setShowSample] = useState(false);

  const filterApi = useDashboardFilters(initialData.todayIso);

  const activePayload = useMemo(
    () => (showSample ? createSampleDashboardPayload(initialData) : initialData),
    [initialData, showSample]
  );

  const metrics = useDashboardMetrics(activePayload, filterApi.filters);

  const refresh = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router]);

  return {
    payload: activePayload,
    metrics,
    isRefreshing,
    refresh,
    showSample,
    setShowSample,
    ...filterApi,
  };
}
