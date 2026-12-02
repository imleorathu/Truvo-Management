"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TRUVO_CHART_COLORS } from "./ChartCard";

export type AreaSeriesConfig = {
  key: string;
  label: string;
  color: string;
  fillOpacity?: number;
};

export function AnalyticsAreaChart({
  data,
  xKey,
  series,
  height = 250,
  valueFormatter,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: AreaSeriesConfig[];
  height?: number;
  valueFormatter?: (value: number, name: string) => string;
}) {
  const uid = useId().replaceAll(":", "");

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient
                key={s.key}
                id={`grad-${uid}-${s.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="5%"
                  stopColor={s.color}
                  stopOpacity={s.fillOpacity ?? 0.24}
                />
                <stop offset="95%" stopColor={s.color} stopOpacity={0.01} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke={TRUVO_CHART_COLORS.grid}
            strokeOpacity={0.65}
          />
          <XAxis
            dataKey={xKey}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={22}
            tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.muted }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tickMargin={6}
            allowDecimals={false}
            tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.muted }}
          />
          <Tooltip
            cursor={{ stroke: TRUVO_CHART_COLORS.brand, strokeWidth: 1, strokeDasharray: "3 3" }}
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
                              className="h-2 w-2 rounded-full"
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
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              fill={`url(#grad-${uid}-${s.key})`}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "rgb(var(--bg-surface))" }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
