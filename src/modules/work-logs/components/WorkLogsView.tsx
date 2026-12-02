"use client";

import { useMemo, useState } from "react";
import styles from "@/components/time-tracking.module.css";
import { eachDayOfInterval, endOfWeek, format, startOfWeek } from "date-fns";
import {
  deleteTimeEntry,
  logManualTime,
  startTimer,
  stopTimer,
  updateTimesheetApproval,
} from "@/lib/actions";
import {
  Button,
  Card,
  FieldLabel,
  SubmitButton,
  Input,
  Select,
  StatusPill,
  UserAvatar,
} from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { formatMinutes, getLocalWorkDate } from "@/utils";
import { CheckCircle2, Play, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTimeTracker } from "../hooks/useTimeTracker";
import type { WorkLogEntry } from "../types/work-log.types";

export function WorkLogsView({
  entries,
  projects,
  tasks,
  canApprove,
}: {
  entries: WorkLogEntry[];
  projects: { id: string; title: string }[];
  tasks: { id: string; title: string }[];
  canApprove: boolean;
}) {
  const { running, formattedClock } = useTimeTracker(entries);
  const [projectFilter, setProjectFilter] = useState("all");
  const [billableFilter, setBillableFilter] = useState("all");

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (projectFilter !== "all" && e.project_id !== projectFilter) return false;
      if (billableFilter === "billable" && !e.billable) return false;
      if (billableFilter === "non_billable" && e.billable) return false;
      return true;
    });
  }, [entries, projectFilter, billableFilter]);

  const totalBillableMin = filteredEntries
    .filter((e) => e.billable)
    .reduce((a, b) => a + b.duration_minutes, 0);
  const totalNonBillableMin = filteredEntries
    .filter((e) => !e.billable)
    .reduce((a, b) => a + b.duration_minutes, 0);
  const totalMinutes = totalBillableMin + totalNonBillableMin;
  const billableRatio =
    totalMinutes > 0 ? Math.round((totalBillableMin / totalMinutes) * 100) : 0;

  const todayIso = getLocalWorkDate();
  const weeklyDays = useMemo(() => {
    const now = new Date(`${todayIso}T12:00:00Z`);
    return eachDayOfInterval({
      start: startOfWeek(now, { weekStartsOn: 1 }),
      end: endOfWeek(now, { weekStartsOn: 1 }),
    }).map((d) => {
      const iso = format(d, "yyyy-MM-dd");
      const minutes = filteredEntries
        .filter((e) => e.work_date === iso)
        .reduce((sum, e) => sum + e.duration_minutes, 0);
      return { iso, label: format(d, "EEE dd"), minutes };
    });
  }, [filteredEntries, todayIso]);
  const maxDayMinutes = Math.max(60, ...weeklyDays.map((d) => d.minutes));

  return (
    <div className={`${styles.page} min-w-0 space-y-6`}>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Billable hours"
          value={`${(totalBillableMin / 60).toFixed(1)}h`}
          detail={formatMinutes(totalBillableMin)}
          accent
        />
        <StatCard
          label="Non-billable hours"
          value={`${(totalNonBillableMin / 60).toFixed(1)}h`}
          detail={formatMinutes(totalNonBillableMin)}
        />
        <StatCard
          label="Billable ratio"
          value={`${billableRatio}%`}
          detail={`${filteredEntries.length} work log entries`}
        />
      </div>

      {/* Live Timer */}
      <Card className={`${styles.timer} p-4 text-ink sm:p-6`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-[12px] text-secondary">Live work timer</div>
            <div className="type-display mt-1 font-mono text-[40px] font-medium tabular-nums">
              {formattedClock}
            </div>
            {running && (
              <div className="mt-1 text-[13px] text-secondary">
                Running: {running.description}
              </div>
            )}
          </div>
          {running ? (
            <Button
              size="lg"
              onClick={async () => {
                await stopTimer(running.id);
                toast.success("Timer stopped and saved to work logs.");
              }}
            >
              <Square size={15} /> Stop and save session
            </Button>
          ) : (
            <form
              action={async (fd) => {
                await startTimer(fd);
                toast.success("Timer started.");
              }}
              className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2"
            >
              <input
                aria-label="Work description"
                name="description"
                required
                placeholder="What are you working on?"
                className="h-10 min-w-0 w-full sm:w-auto sm:min-w-[200px] flex-1 rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-brand"
              />
              <select
                aria-label="Project"
                name="project_id"
                className="h-10 min-w-0 max-w-full rounded-[8px] border border-line bg-surface px-3 text-[12px] text-ink outline-none focus:border-brand"
              >
                <option value="">Project (optional)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Task"
                name="task_id"
                className="h-10 min-w-0 max-w-full rounded-[8px] border border-line bg-surface px-3 text-[12px] text-ink outline-none focus:border-brand"
              >
                <option value="">Task (optional)</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <SubmitButton pendingText="Starting...">
                <Play size={14} /> Start timer
              </SubmitButton>
            </form>
          )}
        </div>
      </Card>

      {/* Weekly Timesheet Strip */}
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-medium text-ink">Weekly timesheet</h3>
          <span className="font-mono text-[12px] text-muted">
            {formatMinutes(weeklyDays.reduce((s, d) => s + d.minutes, 0))} this week
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {weeklyDays.map((day) => {
            const pct = Math.max(4, Math.round((day.minutes / maxDayMinutes) * 100));
            return (
              <div key={day.iso} className="flex flex-col items-center gap-2">
                <div className="flex h-24 w-full items-end rounded-[8px] bg-surface-muted p-1.5">
                  <div
                    className="w-full rounded-[4px] bg-brand"
                    style={{ height: `${day.minutes > 0 ? pct : 0}%` }}
                  />
                </div>
                <div className="text-center">
                  <div className="font-mono text-[11px] text-ink">
                    {day.minutes > 0 ? formatMinutes(day.minutes) : "—"}
                  </div>
                  <div className="text-[11px] text-muted">{day.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Manual Work Log Form */}
      <Card className="p-5">
        <h3 className="text-[15px] font-medium text-ink">Log work entry</h3>
        <form
          action={async (fd) => {
            try {
              await logManualTime(fd);
              toast.success("Work log entry saved.");
            } catch (e: unknown) {
              toast.error(e instanceof Error ? e.message : "Failed to log work.");
            }
          }}
          className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5"
        >
          <div className="md:col-span-2">
            <FieldLabel>Work description *</FieldLabel>
            <Input aria-label="Work description"
                name="description" required placeholder="Campaign audit and reporting" />
          </div>
          <div>
            <FieldLabel>Project</FieldLabel>
            <Select aria-label="Project"
                name="project_id" defaultValue="">
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Duration (minutes) *</FieldLabel>
            <Input aria-label="Duration in minutes" name="duration_minutes" type="number" min={1} required placeholder="90" />
          </div>
          <div>
            <FieldLabel>Date *</FieldLabel>
            <Input
              aria-label="Work date" name="work_date"
              type="date"
              required
              defaultValue={todayIso}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2 xl:col-span-5">
            <label className="inline-flex items-center gap-2 text-[13px] text-ink">
              <input
                type="checkbox"
                name="billable"
                defaultChecked
                className="h-4 w-4 accent-[#FA3002]"
              />
              Billable time
            </label>
            <SubmitButton size="sm" pendingText="Adding log...">
              Add work log
            </SubmitButton>
          </div>
        </form>
      </Card>

      {/* Filters + Table */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="h-9 w-48 text-[13px]"
        >
          <option value="all">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by billable status"
          value={billableFilter}
          onChange={(e) => setBillableFilter(e.target.value)}
          className="h-9 w-40 text-[13px]"
        >
          <option value="all">All entries</option>
          <option value="billable">Billable only</option>
          <option value="non_billable">Non-billable</option>
        </Select>
      </div>

      <Card className="overflow-hidden">
        <div role="region" aria-label="Work logs" tabIndex={0} className="scrollbar-thin overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
          <table className="w-full min-w-[740px] text-left text-[13px]">
            <thead className="border-b border-line bg-surface-muted text-[12px] font-medium text-muted">
              <tr>
                <th className="px-5 py-3">Work description</th>
                <th className="px-5 py-3">Member</th>
                <th className="px-5 py-3">Project / task</th>
                <th className="px-5 py-3">Duration</th>
                <th className="px-5 py-3">Billable</th>
                <th className="px-5 py-3">Approval</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted">
                    No work logs recorded yet.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((e) => (
                  <tr key={e.id} className="hover:bg-surface-muted/60">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-ink">{e.description || "No description"}</div>
                      <div className="font-mono text-[11px] text-muted">{e.work_date}</div>
                    </td>
                    <td className="px-5 py-3.5 text-ink"><span className="flex items-center gap-2"><UserAvatar userId={e.user_id} src={e.user_avatar_url} name={e.user_name} />{e.user_name}</span></td>
                    <td className="px-5 py-3.5 text-muted">
                      {e.project_title && <div>{e.project_title}</div>}
                      {e.task_title && <div>{e.task_title}</div>}
                      {!e.project_title && !e.task_title && "—"}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-ink">
                      {e.is_running
                        ? "Running..."
                        : `${(e.duration_minutes / 60).toFixed(2)}h (${e.duration_minutes}m)`}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill value={e.billable ? "active" : "inactive"} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill value={e.approval_status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canApprove && e.approval_status === "pending" && !e.is_running && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTimesheetApproval(e.id, "approved").then(() =>
                                toast.success("Timesheet approved")
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-[6px] bg-brand px-2 py-1 text-[11px] font-medium text-[#080808]"
                          >
                            <CheckCircle2 size={11} /> Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            deleteTimeEntry(e.id).then(() => toast.success("Deleted"))
                          }
                          className="rounded-lg p-1.5 text-muted hover:text-brand"
                          title="Delete entry"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
