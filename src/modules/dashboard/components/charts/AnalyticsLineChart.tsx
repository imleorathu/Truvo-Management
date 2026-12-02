"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TRUVO_CHART_COLORS } from "./ChartCard";

export type LineSeriesConfig = {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
};

export function AnalyticsLineChart({
  data,
  xKey,
  series,
  height = 240,
  valueFormatter,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: LineSeriesConfig[];
  height?: number;
  valueFormatter?: (value: number, name: string) => string;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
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
            minTickGap={20}
            tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.muted }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fontSize: 11, fill: TRUVO_CHART_COLORS.muted }}
          />
          <Tooltip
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
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dashed ? "4 4" : undefined}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "rgb(var(--bg-surface))" }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
