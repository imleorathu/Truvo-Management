"use client";

import { useState } from "react";
import { Card } from "@/components/ui";
import { cn } from "@/utils";
import type { DateRangeWindow, TrendPoint } from "../types/dashboard.types";

type DashboardTrendChartProps = {
  title: string;
  unit: string;
  totalCurrent: number;
  totalPrevious: number;
  points: TrendPoint[];
  windowInfo: DateRangeWindow;
};

export function DashboardTrendChart({
  title,
  unit,
  totalCurrent,
  totalPrevious,
  points,
  windowInfo,
}: DashboardTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = Math.max(
    1,
    ...points.map((p) => Math.max(p.current, p.previous))
  );
  // Nice intuitive ceiling (1, 2, 4, 5, 8, 10 multiples)
  const niceMax =
    maxVal <= 4
      ? Math.max(4, Math.ceil(maxVal))
      : Math.ceil(maxVal / (maxVal > 20 ? 5 : 2)) * (maxVal > 20 ? 5 : 2);

  const ticks = [niceMax, Math.round(niceMax * 0.5 * 10) / 10, 0];

  const chartW = 640;
  const chartH = 190;
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const count = Math.max(1, points.length);
  const slotW = plotW / count;
  const barW = Math.max(4, Math.min(26, slotW * 0.56));

  const yFor = (val: number) =>
    padT + plotH - (Math.max(0, val) / niceMax) * plotH;

  const prevLinePoints = points
    .map((p, i) => {
      const cx = padL + i * slotW + slotW / 2;
      return `${cx.toFixed(1)},${yFor(p.previous).toFixed(1)}`;
    })
    .join(" ");

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const labelStride = count > 16 ? Math.ceil(count / 8) : count > 10 ? 2 : 1;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-medium text-ink">{title}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[12px] tabular-nums">
            <span className="font-medium text-ink">
              {totalCurrent} {unit}
            </span>
            <span className="text-muted">
              vs {totalPrevious} {unit} ({windowInfo.baselineLabel})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-[12px] text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-brand" />
            Selected period
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t-[1.5px] border-dashed border-muted" />
            Prior period
          </span>
        </div>
      </div>

      {/* Exact hover readout bar (keeps mobile & desktop clean without clipping) */}
      <div className="mt-3 flex min-h-[24px] items-center justify-between rounded-[7px] bg-surface-muted/60 px-3 py-1 font-mono text-[11px] tabular-nums">
        {activePoint ? (
          <>
            <span className="text-ink">
              {activePoint.iso}:{" "}
              <strong className="font-medium text-brand-ink dark:text-brand">
                {activePoint.current} {unit}
              </strong>{" "}
              · prior {activePoint.previous} {unit}
            </span>
            {activePoint.annotation && (
              <span className="truncate text-secondary">
                Milestone: {activePoint.annotation}
              </span>
            )}
          </>
        ) : (
          <span className="text-muted">
            {windowInfo.startIso} → {windowInfo.endIso}
          </span>
        )}
      </div>

      <div className="mt-3 touch-pan-y">
        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          role="img"
          aria-label={`${title}: total ${totalCurrent} ${unit}`}
          className="h-[205px] w-full select-none overflow-visible"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Horizontal gridlines + Y ticks (zero-based) */}
          {ticks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  x2={chartW - padR}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeWidth={1}
                  className="text-line"
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-muted font-mono text-[10px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Primary zero-based bars */}
          {points.map((p, i) => {
            const x = padL + i * slotW + (slotW - barW) / 2;
            const y = yFor(p.current);
            const h = Math.max(p.current > 0 ? 3 : 0, padT + plotH - y);
            const isHovered = hoveredIdx === i;
            return (
              <g
                key={p.iso}
                onMouseEnter={() => setHoveredIdx(i)}
                onFocus={() => setHoveredIdx(i)}
                tabIndex={0}
                role="button"
                aria-label={`${p.iso}: ${p.current} ${unit}, prior ${p.previous} ${unit}`}
                className="cursor-pointer focus:outline-none"
              >
                <rect
                  x={padL + i * slotW}
                  y={padT}
                  width={slotW}
                  height={plotH}
                  fill="transparent"
                />
                {isHovered && (
                  <rect
                    x={padL + i * slotW + 1}
                    y={padT}
                    width={Math.max(1, slotW - 2)}
                    height={plotH}
                    rx={4}
                    className="fill-surface-muted/80"
                  />
                )}
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={3}
                  className={cn(
                    "transition-opacity",
                    isHovered ? "fill-brand" : "fill-brand/85"
                  )}
                />
                {p.annotation && (
                  <circle
                    cx={padL + i * slotW + slotW / 2}
                    cy={padT + 4}
                    r={3}
                    className="fill-ink"
                  />
                )}
              </g>
            );
          })}

          {/* Previous-period dashed reference line */}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              points={prevLinePoints}
              className="pointer-events-none text-muted"
            />
          )}

          {/* X-axis date labels */}
          {points.map((p, i) => {
            if (i % labelStride !== 0 && i !== points.length - 1) return null;
            const cx = padL + i * slotW + slotW / 2;
            return (
              <text
                key={`lbl-${p.iso}`}
                x={cx}
                y={chartH - 6}
                textAnchor="middle"
                className="fill-muted font-mono text-[10px]"
              >
                {p.label}
              </text>
            );
          })}
        </svg>
      </div>
    </Card>
  );
}
