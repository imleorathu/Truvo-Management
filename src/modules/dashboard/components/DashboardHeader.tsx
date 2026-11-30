"use client";

import { format, parseISO } from "date-fns";
import { RefreshCw } from "lucide-react";
import { cn } from "@/utils";
import { DashboardFilters } from "./DashboardFilters";
import type {
  DashboardFiltersState,
  DashboardRoleTier,
  DateRangePreset,
  DateRangeWindow,
} from "../types/dashboard.types";

type DashboardHeaderProps = {
  userFullName: string;
  organizationName: string;
  role: string;
  roleTier: DashboardRoleTier;
  todayIso: string;
  fetchedAt: string;
  isRefreshing: boolean;
  isSample?: boolean;
  filters: DashboardFiltersState;
  windowInfo: DateRangeWindow;
  members: { user_id: string; full_name: string }[];
  projects: { id: string; title: string }[];
  onRefresh: () => void;
  onPresetChange: (preset: DateRangePreset) => void;
  onApplyCustomRange: (startIso: string, endIso: string) => void;
  onMemberChange: (memberId: string) => void;
  onProjectChange: (projectId: string) => void;
  onReset: () => void;
  onExitSample?: () => void;
};

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardHeader({
  userFullName,
  organizationName,
  role,
  roleTier,
  todayIso,
  fetchedAt,
  isRefreshing,
  isSample,
  filters,
  windowInfo,
  members,
  projects,
  onRefresh,
  onPresetChange,
  onApplyCustomRange,
  onMemberChange,
  onProjectChange,
  onReset,
  onExitSample,
}: DashboardHeaderProps) {
  const firstName = userFullName.trim().split(/\s+/)[0] || "Team";
  const parsedToday = parseISO(todayIso);
  const parsedFetched = parseISO(fetchedAt);
  const dateLabel = Number.isNaN(parsedToday.getTime())
    ? todayIso
    : format(parsedToday, "EEE, dd MMM yyyy");
  const updatedLabel = Number.isNaN(parsedFetched.getTime())
    ? "just now"
    : format(parsedFetched, "HH:mm");
  const greeting = greetingForHour(
    Number.isNaN(parsedFetched.getTime()) ? 10 : parsedFetched.getHours()
  );

  return (
    <header className="space-y-3">
      {isSample && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-brand/30 bg-brand/[.06] px-4 py-2 text-[13px]">
          <div className="flex items-center gap-2">
            <span className="rounded bg-brand px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#080808]">
              SAMPLE
            </span>
            <span className="text-ink">Preview dataset active</span>
          </div>
          {onExitSample && (
            <button
              type="button"
              onClick={onExitSample}
              className="text-[12px] font-medium text-brand-ink hover:underline dark:text-brand"
            >
              Hide sample
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="type-title text-[24px] font-medium text-ink sm:text-[26px]">
            Overview
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-secondary">
            <span>
              {greeting}, {firstName}
            </span>
            <span aria-hidden="true" className="text-muted">
              ·
            </span>
            <span className="font-mono text-[12px] tabular-nums text-muted">
              {dateLabel}
            </span>
            <span aria-hidden="true" className="text-muted">
              ·
            </span>
            <span className="capitalize text-muted">
              {organizationName} ({role.replaceAll("_", " ")})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 font-mono text-[11px] tabular-nums text-muted",
              isRefreshing && "border-brand/30 text-ink"
            )}
            aria-live="polite"
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                isRefreshing ? "animate-pulse bg-brand" : "bg-ink/45"
              )}
            />
            {isRefreshing ? "Refreshing" : `Updated ${updatedLabel}`}
          </span>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh dashboard data"
            title="Refresh dashboard data"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-line bg-surface text-secondary transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              strokeWidth={1.6}
              className={cn(isRefreshing && "animate-spin text-brand")}
            />
          </button>

          <DashboardFilters
            filters={filters}
            windowInfo={windowInfo}
            roleTier={roleTier}
            members={members}
            projects={projects}
            onPresetChange={onPresetChange}
            onApplyCustomRange={onApplyCustomRange}
            onMemberChange={onMemberChange}
            onProjectChange={onProjectChange}
            onReset={onReset}
          />
        </div>
      </div>
    </header>
  );
}
