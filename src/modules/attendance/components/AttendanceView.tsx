"use client";

import { useMemo, useState } from "react";
import styles from "@/components/time-tracking.module.css";
import { format, startOfMonth, endOfMonth, eachDayOfInterval } from "date-fns";
import { Check, Coffee, LogIn, LogOut, MessageSquare, X } from "lucide-react";
import { Button, Card, Input, Select, StatusPill, UserAvatar } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { cn, formatMinutes, formatMonthYearInTz, formatTimeInTz } from "@/utils";
import { useAttendance } from "../hooks/useAttendance";
import type { AttendancePageData } from "../types/attendance.types";

export function AttendanceView({ data }: { data: AttendancePageData }) {
  const {
    busy,
    isClockedIn,
    isOnBreak,
    formattedElapsed,
    handleClockIn,
    handleClockOut,
    handleToggleBreak,
    handleRequestCorrection,
    handleReviewCorrection,
  } = useAttendance(data.myTodayRecord);

  const [workMode, setWorkMode] = useState<"present" | "remote">("present");
  const [shiftNote, setShiftNote] = useState("");
  const [tab, setTab] = useState<"history" | "calendar">("history");
  const [memberFilter, setMemberFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [correctionRecordId, setCorrectionRecordId] = useState<string | null>(null);
  const [correctionNote, setCorrectionNote] = useState("");

  const todayRecords = useMemo(
    () => data.records.filter((r) => r.work_date === data.todayDate),
    [data.records, data.todayDate]
  );

  const myRecords = useMemo(
    () => data.records.filter((r) => r.user_id === data.currentUserId),
    [data.records, data.currentUserId]
  );

  const filteredRecords = useMemo(() => {
    return data.records.filter((r) => {
      if (memberFilter !== "all" && r.user_id !== memberFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      return true;
    });
  }, [data.records, memberFilter, statusFilter]);

  const monthPrefix = data.todayDate.slice(0, 7);
  const myMonthlyMinutes = myRecords
    .filter((r) => r.work_date.startsWith(monthPrefix))
    .reduce((sum, r) => sum + r.worked_minutes, 0);
  const myMonthlyDays = myRecords.filter((r) =>
    r.work_date.startsWith(monthPrefix)
  ).length;
  const lateToday = todayRecords.filter(
    (r) => r.is_late || r.status === "late"
  ).length;
  const pendingCorrections = data.records.filter(
    (r) => r.approval_status === "pending_correction"
  ).length;

  const calendarDays = useMemo(() => {
    const anchor = new Date(`${data.todayDate}T12:00:00Z`);
    return eachDayOfInterval({
      start: startOfMonth(anchor),
      end: endOfMonth(anchor),
    });
  }, [data.todayDate]);

  const myRecordByDate = useMemo(
    () => Object.fromEntries(myRecords.map((r) => [r.work_date, r])),
    [myRecords]
  );

  return (
    <div className={`${styles.page} min-w-0 space-y-6`}>
      {/* KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Team present today"
          value={`${todayRecords.length}/${data.members.length}`}
          detail={`${lateToday} late arrival${lateToday === 1 ? "" : "s"}`}
          accent
        />
        <StatCard
          label="Your monthly hours"
          value={formatMinutes(myMonthlyMinutes)}
          detail={`${myMonthlyDays} day${myMonthlyDays === 1 ? "" : "s"} logged this month`}
        />
        <StatCard
          label="Today status"
          value={
            data.myTodayRecord
              ? data.myTodayRecord.clock_out_at
                ? "Completed"
                : isOnBreak
                ? "On break"
                : "Clocked in"
              : "Not clocked in"
          }
          detail={
            data.myTodayRecord
              ? `In at ${formatTimeInTz(data.myTodayRecord.clock_in_at)}`
              : "Cutoff 09:15 local time"
          }
        />
        <StatCard
          label="Pending corrections"
          value={pendingCorrections}
          detail={data.canApprove ? "Requires manager review" : "Submitted adjustments"}
        />
      </div>

      {/* Live Daily Clock-In / Clock-Out Console */}
      <Card className={`${styles.timer} p-4 text-ink sm:p-6`}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-[12px] text-secondary">
              Daily attendance · {data.todayDate}
            </div>
            <div className="type-display mt-1 font-mono text-[40px] font-medium tabular-nums text-ink">
              {formattedElapsed}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-[13px] text-secondary">
              {data.myTodayRecord ? (
                <>
                  <span>
                    Clocked in {formatTimeInTz(data.myTodayRecord.clock_in_at)}
                  </span>
                  {data.myTodayRecord.clock_out_at && (
                    <span>
                      · Out {formatTimeInTz(data.myTodayRecord.clock_out_at)}
                    </span>
                  )}
                  {data.myTodayRecord.break_minutes > 0 && (
                    <span>· {data.myTodayRecord.break_minutes}m break</span>
                  )}
                </>
              ) : (
                <span>Ready to start your shift</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!data.myTodayRecord ? (
              <>
                <select
                  aria-label="Work location"
                  value={workMode}
                  onChange={(e) =>
                    setWorkMode(e.target.value as "present" | "remote")
                  }
                  className="h-10 min-w-0 max-w-full rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink outline-none focus:border-brand"
                >
                  <option value="present">In studio</option>
                  <option value="remote">Remote</option>
                </select>
                <input
                  aria-label="Shift note"
                  value={shiftNote}
                  onChange={(e) => setShiftNote(e.target.value)}
                  placeholder="Optional shift note"
                  className="h-10 min-w-0 w-full sm:w-auto sm:min-w-[200px] rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-muted outline-none focus:border-brand"
                />
                <Button
                  size="lg"
                  disabled={busy}
                  onClick={() => handleClockIn(workMode, shiftNote)}
                >
                  <LogIn size={16} strokeWidth={1.5} /> Clock in
                </Button>
              </>
            ) : isClockedIn ? (
              <>
                <input
                  aria-label="Shift note"
                  value={shiftNote}
                  onChange={(e) => setShiftNote(e.target.value)}
                  placeholder="Wrap-up note (optional)"
                  className="h-10 min-w-0 w-full sm:w-auto sm:min-w-[180px] rounded-[8px] border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-muted outline-none focus:border-brand"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleToggleBreak}
                  className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-line bg-surface-muted px-4 text-[13px] font-medium text-ink hover:bg-surface disabled:opacity-50"
                >
                  <Coffee size={15} strokeWidth={1.5} />
                  {isOnBreak ? "End break" : "Start break"}
                </button>
                <Button
                  size="lg"
                  disabled={busy}
                  onClick={() => handleClockOut(shiftNote)}
                >
                  <LogOut size={16} strokeWidth={1.5} /> Clock out
                </Button>
              </>
            ) : (
              <div className="rounded-[8px] border border-line bg-surface px-4 py-2.5 text-[13px] text-secondary">
                Shift completed ({formatMinutes(data.myTodayRecord.worked_minutes)})
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Toolbar: History vs Calendar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedControl
          id="attendance-view"
          value={tab}
          onChange={setTab}
          options={[
            { value: "history", label: "Attendance ledger" },
            { value: "calendar", label: "Monthly calendar" },
          ]}
        />

        {tab === "history" && (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter by team member"
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="h-9 w-44 text-[13px]"
            >
              <option value="all">All team members</option>
              {data.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by attendance status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-36 text-[13px]"
            >
              <option value="all">All statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="remote">Remote</option>
              <option value="half_day">Half day</option>
              <option value="on_leave">On leave</option>
            </Select>
          </div>
        )}
      </div>

      {/* Correction Modal Inline Drawer */}
      {correctionRecordId && (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-medium text-ink">
              Request attendance correction
            </h3>
            <button
              type="button"
              onClick={() => {
                setCorrectionRecordId(null);
                setCorrectionNote("");
              }}
              aria-label="Close correction request"
              className="shrink-0 p-2 text-muted hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Correction explanation"
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="Explain missed punch or adjusted time..."
              className="flex-1"
            />
            <Button
              size="sm"
              disabled={busy}
              onClick={async () => {
                await handleRequestCorrection(correctionRecordId, correctionNote);
                setCorrectionRecordId(null);
                setCorrectionNote("");
              }}
            >
              Submit request
            </Button>
          </div>
        </Card>
      )}

      {tab === "history" ? (
        <Card className="overflow-hidden">
          <div role="region" aria-label="Attendance records" tabIndex={0} className="scrollbar-thin overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
            <table className="w-full min-w-[780px] text-left text-[13px]">
              <thead className="border-b border-line bg-surface-muted text-[12px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Clock in / out</th>
                  <th className="px-5 py-3">Worked</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Approval</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-muted">
                      No attendance records found. Clock in above to log today&apos;s shift.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-muted/60">
                      <td className="px-5 py-3.5 font-mono text-[12px] text-ink">
                        {r.work_date}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-ink">
                        <div><span className="flex items-center gap-2"><UserAvatar userId={r.user_id} src={r.user_avatar_url} name={r.user_name} />{r.user_name}</span></div>
                        {r.correction_note && (
                          <div className="mt-0.5 text-[12px] font-normal text-secondary">
                            Note: {r.correction_note}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[12px] text-secondary">
                        {formatTimeInTz(r.clock_in_at)} →{" "}
                        {r.clock_out_at
                          ? formatTimeInTz(r.clock_out_at)
                          : "Active"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[12px] text-ink">
                        {r.clock_out_at ? formatMinutes(r.worked_minutes) : "In progress"}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill value={r.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill value={r.approval_status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {r.user_id === data.currentUserId && (
                            <button
                              type="button"
                              onClick={() => {
                                setCorrectionRecordId(r.id);
                                setCorrectionNote(r.correction_note ?? "");
                              }}
                              className="inline-flex items-center gap-1 rounded-[6px] border border-line px-2 py-1 text-[12px] text-secondary hover:text-ink"
                            >
                              <MessageSquare size={12} /> Correction
                            </button>
                          )}
                          {data.canApprove &&
                            r.approval_status === "pending_correction" && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleReviewCorrection(r.id, "approved")
                                  }
                                  className="inline-flex items-center gap-1 rounded-[6px] bg-brand px-2 py-1 text-[12px] font-medium text-[#080808]"
                                >
                                  <Check size={12} /> Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleReviewCorrection(r.id, "rejected")
                                  }
                                  className="inline-flex items-center gap-1 rounded-[6px] border border-line px-2 py-1 text-[12px] text-secondary hover:text-ink"
                                >
                                  <X size={12} /> Reject
                                </button>
                              </>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-medium text-ink">
              Your {formatMonthYearInTz(data.todayDate)} attendance calendar
            </h3>
            <span className="font-mono text-[12px] text-muted">
              {myMonthlyDays} shifts · {formatMinutes(myMonthlyMinutes)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
            {calendarDays.map((day) => {
              const iso = format(day, "yyyy-MM-dd");
              const rec = myRecordByDate[iso];
              const isToday = iso === data.todayDate;
              return (
                <div
                  key={iso}
                  className={cn(
                    "rounded-[10px] border p-3 text-[12px]",
                    isToday
                      ? "border-brand bg-brand/5"
                      : rec
                      ? "border-line bg-surface"
                      : "border-line bg-surface-muted/50"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-medium text-ink">
                      {format(day, "dd")}
                    </span>
                    <span className="text-[11px] text-muted">
                      {format(day, "EEE")}
                    </span>
                  </div>
                  <div className="mt-2">
                    {rec ? (
                      <>
                        <div className="font-mono text-[11px] text-ink">
                          {rec.clock_out_at
                            ? formatMinutes(rec.worked_minutes)
                            : "Active"}
                        </div>
                        <div className="mt-0.5 text-[11px] text-secondary">
                          {rec.status.replaceAll("_", " ")}
                        </div>
                      </>
                    ) : (
                      <div className="text-[11px] text-muted">—</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
