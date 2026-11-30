"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui";
import { cn } from "@/utils";
import type { AttentionItem } from "../types/dashboard.types";

const INITIAL_LIMIT = 7;

export function AttentionCenter({
  items,
  isEmptyWorkspace,
}: {
  items: AttentionItem[];
  isEmptyWorkspace: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<"all" | "tasks" | "projects" | "ops">("all");

  const filtered = items.filter((item) => {
    if (categoryFilter === "all") return true;
    if (categoryFilter === "tasks") {
      return ["overdue_task", "blocked_task", "unassigned_task"].includes(item.category);
    }
    if (categoryFilter === "projects") {
      return ["project_risk", "pending_review"].includes(item.category);
    }
    return ["attendance_exception", "overload"].includes(item.category);
  });

  const visible = expanded ? filtered : filtered.slice(0, INITIAL_LIMIT);

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <AlertCircle
            size={16}
            strokeWidth={1.6}
            className={items.length > 0 ? "text-brand" : "text-muted"}
          />
          <h2 className="text-[15px] font-medium text-ink">Needs attention</h2>
          <span
            className={cn(
              "inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-medium tabular-nums",
              items.length > 0
                ? "bg-brand/[.12] text-brand-ink dark:text-brand"
                : "bg-surface-muted text-muted"
            )}
          >
            {items.length}
          </span>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ["all", "All"],
                ["tasks", "Tasks"],
                ["projects", "Projects"],
                ["ops", "Team"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={cn(
                  "rounded-[6px] px-2 py-1 text-[12px] font-medium transition-colors",
                  categoryFilter === key
                    ? "bg-brand/[.08] text-ink ring-1 ring-inset ring-brand/25"
                    : "text-muted hover:bg-surface-muted hover:text-ink"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
          <CheckCircle2 size={18} strokeWidth={1.5} className="text-muted" />
          <div className="mt-2 text-[14px] font-medium text-ink">
            {isEmptyWorkspace ? "No operational data yet" : "No items need attention"}
          </div>
          <div className="mt-1 text-[12px] text-muted">
            {isEmptyWorkspace
              ? "Add projects or tasks to start monitoring deadlines and risks."
              : "All tracked tasks, projects, and check-ins are on schedule."}
          </div>
        </div>
      ) : (
        <div className="divide-y divide-line">
          {visible.map((item) => {
            const isCritical = item.severity === "critical";
            const isHigh = item.severity === "high";
            return (
              <div
                key={item.id}
                className="flex flex-col gap-2.5 px-5 py-3 transition-colors hover:bg-surface-muted/50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        isCritical
                          ? "bg-brand"
                          : isHigh
                          ? "bg-brand/70"
                          : "bg-ink/45"
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[14px] font-medium text-ink">
                      {item.title}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-[5px] px-1.5 py-0.5 font-mono text-[11px] font-medium",
                        isCritical || isHigh
                          ? "bg-brand/[.09] text-brand-ink dark:text-brand"
                          : "bg-surface-muted text-secondary"
                      )}
                    >
                      {item.statusLabel}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-4 text-[12px] text-muted">
                    <span className="truncate">{item.context}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate text-secondary">{item.ownerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{item.priority}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {item.dueLabel}
                    </span>
                  </div>
                </div>

                <Link
                  href={item.actionHref}
                  className="inline-flex h-8 shrink-0 items-center justify-center gap-1 self-start rounded-[7px] border border-line bg-surface px-2.5 text-[12px] font-medium text-ink transition-colors hover:border-brand/40 hover:bg-brand/[.05] sm:self-center"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowUpRight size={13} strokeWidth={1.6} />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > INITIAL_LIMIT && (
        <div className="border-t border-line px-5 py-2.5 text-right">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[12px] font-medium text-secondary hover:text-ink"
          >
            {expanded
              ? "Show fewer"
              : `Show all ${filtered.length} items`}
          </button>
        </div>
      )}
    </Card>
  );
}
