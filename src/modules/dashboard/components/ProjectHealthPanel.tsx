"use client";

import Link from "next/link";
import { ArrowUpRight, FolderKanban } from "lucide-react";
import { Card, StatusPill } from "@/components/ui";
import { cn } from "@/utils";
import type {
  ProjectFilterTab,
  ProjectHealthRow,
} from "../types/dashboard.types";

const FILTER_TABS: { key: ProjectFilterTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "at_risk", label: "At risk" },
  { key: "completed", label: "Completed" },
];

export function ProjectHealthPanel({
  projects,
  activeTab,
  onTabChange,
}: {
  projects: ProjectHealthRow[];
  activeTab: ProjectFilterTab;
  onTabChange: (tab: ProjectFilterTab) => void;
}) {
  const filtered = projects.filter((p) => {
    if (activeTab === "all") return true;
    if (activeTab === "at_risk") return p.isAtRisk;
    if (activeTab === "completed") return p.status === "completed";
    return p.status !== "completed" && p.status !== "archived";
  });

  const atRiskCount = projects.filter((p) => p.isAtRisk).length;

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <FolderKanban size={16} strokeWidth={1.6} className="text-secondary" />
          <h2 className="text-[15px] font-medium text-ink">Project health</h2>
          <span className="font-mono text-[12px] tabular-nums text-muted">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {FILTER_TABS.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onTabChange(t.key)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[12px] font-medium transition-colors",
                    active
                      ? "bg-brand/[.08] text-ink ring-1 ring-inset ring-brand/25"
                      : "text-muted hover:bg-surface-muted hover:text-ink"
                  )}
                >
                  <span>{t.label}</span>
                  {t.key === "at_risk" && atRiskCount > 0 && (
                    <span className="font-mono text-[10px] text-brand-ink dark:text-brand">
                      {atRiskCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-secondary hover:text-ink"
          >
            All <ArrowUpRight size={13} strokeWidth={1.6} />
          </Link>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
          <div className="text-[14px] font-medium text-ink">No matching projects</div>
          <Link
            href="/projects?new=1"
            className="mt-2 text-[12px] font-medium text-brand-ink hover:underline dark:text-brand"
          >
            Create project
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-line">
          {filtered.slice(0, 7).map((p) => (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className="block px-5 py-3.5 transition-colors hover:bg-surface-muted/50"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[14px] font-medium text-ink">
                      {p.title}
                    </span>
                    {p.isAtRisk && p.riskReason && (
                      <span
                        title={
                          p.expectedPct !== null
                            ? `Actual ${p.completionPct}% vs expected ${p.expectedPct}% schedule pace`
                            : "Past target due date"
                        }
                        className="shrink-0 rounded-[5px] bg-brand/[.10] px-1.5 py-0.5 font-mono text-[11px] font-medium text-brand-ink dark:text-brand"
                      >
                        {p.riskReason}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                    <span>{p.clientName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{p.managerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {p.teamCount} {p.teamCount === 1 ? "member" : "members"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <StatusPill value={p.status} />
                  <span className="font-mono text-[11px] tabular-nums text-muted">
                    {p.dueDate ?? "No due"}
                  </span>
                </div>
              </div>

              {/* Horizontal completion bar with expected schedule tick */}
              <div className="mt-2.5 flex items-center gap-3">
                <div className="relative h-1.5 flex-1 overflow-visible rounded-full bg-surface-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      p.isAtRisk ? "bg-brand" : "bg-ink/75"
                    )}
                    style={{ width: `${Math.max(2, p.completionPct)}%` }}
                  />
                  {p.expectedPct !== null && p.expectedPct > 0 && p.expectedPct < 100 && (
                    <span
                      title={`Expected schedule pace: ${p.expectedPct}%`}
                      style={{ left: `${p.expectedPct}%` }}
                      className="absolute -top-0.5 h-2.5 w-[2px] -translate-x-1/2 rounded-full bg-ink/50"
                    />
                  )}
                </div>
                <span className="w-20 text-right font-mono text-[11px] tabular-nums text-secondary">
                  {p.completionPct}% · {p.completedTasks}/{p.totalTasks}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
