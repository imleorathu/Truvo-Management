"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { cn } from "@/utils";
import type {
  DashboardFiltersState,
  DashboardRoleTier,
  DateRangePreset,
  DateRangeWindow,
} from "../types/dashboard.types";

const PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7_days", label: "Last 7 days" },
  { value: "last_30_days", label: "Last 30 days" },
  { value: "last_90_days", label: "Last 90 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom range" },
];

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

type DashboardFiltersProps = {
  filters: DashboardFiltersState;
  windowInfo: DateRangeWindow;
  roleTier: DashboardRoleTier;
  members: { user_id: string; full_name: string }[];
  projects: { id: string; title: string }[];
  onPresetChange: (preset: DateRangePreset) => void;
  onApplyCustomRange: (startIso: string, endIso: string) => void;
  onMemberChange: (memberId: string) => void;
  onProjectChange: (projectId: string) => void;
  onReset: () => void;
};

export function DashboardFilters({
  filters,
  windowInfo,
  roleTier,
  members,
  projects,
  onPresetChange,
  onApplyCustomRange,
  onMemberChange,
  onProjectChange,
  onReset,
}: DashboardFiltersProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [monthCursor, setMonthCursor] = useState(() =>
    parseISO(windowInfo.endIso)
  );
  const [draftStart, setDraftStart] = useState(windowInfo.startIso);
  const [draftEnd, setDraftEnd] = useState(windowInfo.endIso);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftStart(windowInfo.startIso);
    setDraftEnd(windowInfo.endIso);
  }, [windowInfo.startIso, windowInfo.endIso]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setCalendarOpen(false);
        setFilterOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setCalendarOpen(false);
        setFilterOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthCursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(monthCursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [monthCursor]);

  const draftDaysCount = useMemo(() => {
    if (!draftStart || !draftEnd) return 1;
    const s = parseISO(draftStart);
    const e = parseISO(draftEnd);
    return Math.max(1, Math.abs(differenceInCalendarDays(e, s)) + 1);
  }, [draftStart, draftEnd]);

  function handleDayClick(iso: string) {
    if (!draftStart || (draftStart && draftEnd && draftStart !== draftEnd)) {
      setDraftStart(iso);
      setDraftEnd(iso);
    } else if (iso < draftStart) {
      setDraftEnd(draftStart);
      setDraftStart(iso);
    } else {
      setDraftEnd(iso);
    }
  }

  const activeFilterCount =
    (filters.memberId !== "all" ? 1 : 0) + (filters.projectId !== "all" ? 1 : 0);

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center gap-2">
      {/* Scope Filters (Team + Project) */}
      {(roleTier !== "team_member" || projects.length > 0) && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setFilterOpen((v) => !v);
              setCalendarOpen(false);
            }}
            aria-expanded={filterOpen}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium transition-colors",
              activeFilterCount > 0
                ? "border-brand/30 bg-brand/[.06] text-ink"
                : "border-line bg-surface text-secondary hover:bg-surface-muted hover:text-ink"
            )}
          >
            <SlidersHorizontal size={14} strokeWidth={1.6} />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-medium text-[#080808]">
                {activeFilterCount}
              </span>
            )}
          </button>

          {filterOpen && (
            <div className="studio-popover fixed inset-x-3 bottom-3 z-50 rounded-[14px] p-4 sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-11 sm:w-72">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[13px] font-medium text-ink">Scope</span>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      setFilterOpen(false);
                    }}
                    className="text-[12px] text-brand hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="space-y-3">
                {roleTier !== "team_member" && (
                  <div>
                    <label
                      htmlFor="dash-team-filter"
                      className="mb-1 block text-[12px] text-muted"
                    >
                      Team member
                    </label>
                    <select
                      id="dash-team-filter"
                      value={filters.memberId}
                      onChange={(e) => onMemberChange(e.target.value)}
                      className="h-9 w-full rounded-[8px] border border-line bg-surface px-2.5 text-[13px] text-ink outline-none focus:border-ink/40"
                    >
                      <option value="all">All team</option>
                      {members.map((m) => (
                        <option key={m.user_id} value={m.user_id}>
                          {m.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="dash-project-filter"
                    className="mb-1 block text-[12px] text-muted"
                  >
                    Project
                  </label>
                  <select
                    id="dash-project-filter"
                    value={filters.projectId}
                    onChange={(e) => onProjectChange(e.target.value)}
                    className="h-9 w-full rounded-[8px] border border-line bg-surface px-2.5 text-[13px] text-ink outline-none focus:border-ink/40"
                  >
                    <option value="all">All projects</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Custom Date Range Trigger */}
      <button
        type="button"
        onClick={() => {
          setCalendarOpen((v) => !v);
          setFilterOpen(false);
        }}
        aria-expanded={calendarOpen}
        aria-haspopup="dialog"
        className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-muted"
      >
        <Calendar size={14} strokeWidth={1.6} className="text-secondary" />
        <span className="tabular-nums">{windowInfo.label}</span>
      </button>

      {/* Backdrop for mobile bottom sheet */}
      {calendarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#080808]/45 sm:hidden"
          onClick={() => setCalendarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Custom Popover Calendar (Bottom sheet on mobile, popover on sm+) */}
      {calendarOpen && (
        <div
          role="dialog"
          aria-label="Select date range"
          className="studio-popover fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-[18px] p-4 sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-11 sm:w-[460px] sm:rounded-[14px]"
        >
          <div className="mb-3 flex items-center justify-between sm:hidden">
            <span className="text-[14px] font-medium text-ink">Date range</span>
            <button
              type="button"
              onClick={() => setCalendarOpen(false)}
              className="rounded-[6px] p-1 text-muted hover:text-ink"
              aria-label="Close calendar"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            {/* Presets column */}
            <div className="grid grid-cols-2 gap-1 sm:flex sm:flex-col sm:border-r sm:border-line sm:pr-3">
              {PRESETS.map((p) => {
                const active = filters.preset === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => {
                      if (p.value === "custom") {
                        onPresetChange("custom");
                      } else {
                        onPresetChange(p.value);
                        setCalendarOpen(false);
                      }
                    }}
                    className={cn(
                      "rounded-[7px] px-2.5 py-1.5 text-left text-[12px] font-medium transition-colors",
                      active
                        ? "bg-brand/[.09] text-ink ring-1 ring-inset ring-brand/25"
                        : "text-secondary hover:bg-surface-muted hover:text-ink"
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Interactive Calendar Grid */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setMonthCursor((m) => subMonths(m, 1))}
                  className="rounded-[6px] p-1 text-secondary hover:bg-surface-muted hover:text-ink"
                  aria-label="Previous month"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="text-[13px] font-medium text-ink">
                  {format(monthCursor, "MMMM yyyy")}
                </span>
                <button
                  type="button"
                  onClick={() => setMonthCursor((m) => addMonths(m, 1))}
                  className="rounded-[6px] p-1 text-secondary hover:bg-surface-muted hover:text-ink"
                  aria-label="Next month"
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] text-muted">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1 font-medium">
                    {w}
                  </div>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-0.5">
                {calendarDays.map((day) => {
                  const iso = format(day, "yyyy-MM-dd");
                  const inMonth = isSameMonth(day, monthCursor);
                  const isEdge = iso === draftStart || iso === draftEnd;
                  const inSelection =
                    Boolean(draftStart && draftEnd) &&
                    iso >= draftStart &&
                    iso <= draftEnd;

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => handleDayClick(iso)}
                      className={cn(
                        "h-8 rounded-[6px] font-mono text-[12px] tabular-nums transition-colors",
                        !inMonth && "opacity-35",
                        isEdge
                          ? "bg-brand font-medium text-[#080808]"
                          : inSelection
                          ? "bg-brand/[.12] text-ink"
                          : "text-ink hover:bg-surface-muted"
                      )}
                    >
                      {format(day, "d")}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  {draftStart} → {draftEnd} · {draftDaysCount}d
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onApplyCustomRange(draftStart, draftEnd);
                    setCalendarOpen(false);
                  }}
                  className="rounded-[7px] bg-brand px-3 py-1.5 text-[12px] font-medium text-[#080808] hover:bg-brand-hover"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
