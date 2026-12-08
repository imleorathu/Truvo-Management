"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TRUVO_CHART_COLORS } from "./ChartCard";

export type BarSeriesConfig = {
  key: string;
  label: string;
  color: string;
  stackId?: string;
};

export function AnalyticsBarChart({
  data,
  xKey,
  series,
  layout = "horizontal",
  height = 250,
  valueFormatter,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: BarSeriesConfig[];
  layout?: "horizontal" | "vertical";
  height?: number;
  valueFormatter?: (value: number, name: string) => string;
}) {
  const isVertical = layout === "vertical";

  return (
    <div className="w-full">
      {series.length > 1 && (
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-secondary">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={layout}
          margin={
            isVertical
              ? { top: 4, right: 12, left: 8, bottom: 0 }
              : { top: 8, right: 8, left: -16, bottom: 0 }
          }
          barCategoryGap="24%"
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={isVertical}
            horizontal={!isVertical}
            stroke={TRUVO_CHART_COLORS.grid}
            strokeOpacity={0.65}
          />
          {isVertical ? (
            <>
              <XAxis
                type="number"
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.muted }}
              />
              <YAxis
                type="category"
                dataKey={xKey}
                width={96}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.secondary }}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey={xKey}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={18}
                tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.muted }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.muted }}
              />
            </>
          )}
          <Tooltip
            cursor={{ fill: "rgb(var(--bg-surface-muted))", fillOpacity: 0.45 }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="rounded-[10px] border border-line bg-surface px-3 py-2 text-[12px] shadow-elevated">
                  <div className="mb-1.5 font-mono text-[11px] font-medium text-muted">
                    {String(label ?? "")}
                  </div>
                  <div className="space-y-1">
                    {payload.map((entry) => {
                      const val = Number(entry.value ?? 0);
                      const name = String(entry.name ?? entry.dataKey ?? "");
                      return (
                        <div
                          key={name}
                          className="flex items-center justify-between gap-4"
                        >
                          <span className="flex items-center gap-1.5 text-secondary">
                            <span
                              className="h-2 w-2 rounded-sm"
                              style={{ backgroundColor: entry.color }}
                            />
                            {name}
                          </span>
                          <span className="font-mono font-medium tabular-nums text-ink">
                            {valueFormatter ? valueFormatter(val, name) : val.toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }}
          />
          {series.map((s, idx) => {
            const isLast = idx === series.length - 1;
            const radius: [number, number, number, number] = isVertical
              ? isLast
                ? [0, 4, 4, 0]
                : [0, 0, 0, 0]
              : isLast || !s.stackId
                ? [4, 4, 0, 0]
                : [0, 0, 0, 0];
            return (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                stackId={s.stackId}
                radius={radius}
                maxBarSize={28}
              />
            );
          })}
        </BarChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
}
