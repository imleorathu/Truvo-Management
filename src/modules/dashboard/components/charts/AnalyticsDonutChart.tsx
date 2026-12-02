"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

export type DonutSlice = {
  key: string;
  label: string;
  value: number;
  color: string;
  sublabel?: string;
};

export function AnalyticsDonutChart({
  data,
  centerValue,
  centerLabel,
  height = 220,
  valueFormatter,
}: {
  data: DonutSlice[];
  centerValue: string | number;
  centerLabel: string;
  height?: number;
  valueFormatter?: (value: number) => string;
}) {
  const nonZero = data.filter((d) => d.value > 0);
  const total = nonZero.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative shrink-0" style={{ width: 190, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={nonZero}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={82}
              paddingAngle={nonZero.length > 1 ? 3 : 0}
              strokeWidth={0}
            >
              {nonZero.map((entry) => (
                <Cell key={entry.key} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0]?.payload as DonutSlice | undefined;
                if (!item) return null;
                const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
                return (
                  <div className="rounded-[10px] border border-line bg-surface px-3 py-2 text-[12px] shadow-elevated">
                    <div className="flex items-center gap-1.5 font-medium text-ink">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-secondary tabular-nums">
                      {valueFormatter ? valueFormatter(item.value) : item.value.toLocaleString()} ({pct}%)
                    </div>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-sans text-[24px] font-medium leading-none tracking-[-0.03em] tabular-nums text-ink">
            {centerValue}
          </span>
          <span className="mt-1 text-[11px] text-muted">{centerLabel}</span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {data.map((slice) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <div
              key={slice.key}
              className="flex items-center justify-between gap-2 text-[12px]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate text-secondary">{slice.label}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2 font-mono tabular-nums">
                <span className="font-medium text-ink">
                  {valueFormatter ? valueFormatter(slice.value) : slice.value.toLocaleString()}
                </span>
                <span className="w-9 text-right text-[11px] text-muted">
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
