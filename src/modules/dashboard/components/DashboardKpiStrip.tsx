"use client";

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
      aria-label="Key performance indicators"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
    >
      {kpis.map((metric) => (
        <DashboardKpiCard
          key={metric.key}
          metric={metric}
          selected={selectedKey === metric.key}
          onSelect={() => onSelect(metric.key)}
        />
      ))}
    </section>
  );
}
