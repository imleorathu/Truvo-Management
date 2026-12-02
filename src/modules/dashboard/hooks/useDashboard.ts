"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSampleDashboardPayload } from "../services/dashboard-metrics.service";
import { useDashboardFilters } from "./useDashboardFilters";
import { useDashboardMetrics } from "./useDashboardMetrics";
import type { DashboardPayload } from "../types/dashboard.types";

export function useDashboard(initialData: DashboardPayload) {
  const router = useRouter();
  const [livePayload, setLivePayload] = useState<DashboardPayload>(initialData);
  const [isFetching, setIsFetching] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [showSample, setShowSample] = useState(false);

  useEffect(() => {
    setLivePayload(initialData);
  }, [initialData]);

  const filterApi = useDashboardFilters(livePayload.todayIso);

  const activePayload = useMemo(
    () => (showSample ? createSampleDashboardPayload(livePayload) : livePayload),
    [livePayload, showSample]
  );

  const metrics = useDashboardMetrics(activePayload, filterApi.filters);

  const refresh = useCallback(async () => {
    setIsFetching(true);
    try {
      const res = await fetch("/api/v1/dashboard", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: DashboardPayload };
        if (json.data) {
          setLivePayload(json.data);
          return;
        }
      }
      startTransition(() => {
        router.refresh();
      });
    } catch {
      startTransition(() => {
        router.refresh();
      });
    } finally {
      setIsFetching(false);
    }
  }, [router]);

  return {
    payload: activePayload,
    metrics,
    isRefreshing: isFetching || isPending,
    refresh,
    showSample,
    setShowSample,
    ...filterApi,
  };
}
