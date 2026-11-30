"use client";

import { cn } from "@/utils";
import { DashboardKpiCard } from "./DashboardKpiCard";
import type { DashboardKpiKey, KpiCardMetric } from "../types/dashboard.types";

export function DashboardKpiStrip({
  kpis,
  selectedKey,
  onSelect,
}: {
  kpis: KpiCardMetric[];
  selectedKey: DashboardKpiKey;
  onSelect: (key: DashboardKpiKey) => void;
}) {
  return (
    <section
      aria-label="Key operational metrics"
      className="studio-card rounded-[12px]"
    >
      <div className="grid grid-cols-2 divide-y divide-line sm:grid-cols-3 xl:grid-cols-6 xl:divide-y-0">
        {kpis.map((metric, idx) => (
          <DashboardKpiCard
            key={metric.key}
            metric={metric}
            selected={selectedKey === metric.key}
            onSelect={() => onSelect(metric.key)}
            className={cn(
              idx % 2 === 1 && "border-l border-line sm:border-l-0",
              idx % 3 !== 0 && "sm:border-l sm:border-line",
              idx > 0 && "xl:border-l xl:border-line"
            )}
          />
        ))}
      </div>
    </section>
  );
}
