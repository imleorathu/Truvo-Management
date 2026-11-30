"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  clockIn,
  clockOut,
  endBreak,
  reviewAttendanceCorrection,
  startBreak,
  submitAttendanceCorrection,
} from "../services/attendance.actions";
import type { AttendanceRecord } from "../types/attendance.types";

export function useAttendance(myTodayRecord: AttendanceRecord | null) {
  const [busy, setBusy] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const isClockedIn = Boolean(myTodayRecord && !myTodayRecord.clock_out_at);
  const isOnBreak = Boolean(myTodayRecord?.break_started_at);

  useEffect(() => {
    if (!myTodayRecord || myTodayRecord.clock_out_at) {
      setElapsedSeconds((myTodayRecord?.worked_minutes ?? 0) * 60);
      return;
    }

    const compute = () => {
      const startMs = new Date(myTodayRecord.clock_in_at).getTime();
      const breakSec = (myTodayRecord.break_minutes ?? 0) * 60;
      const activeBreakSec = myTodayRecord.break_started_at
        ? Math.max(
            0,
            Math.floor(
              (Date.now() - new Date(myTodayRecord.break_started_at).getTime()) /
                1000
            )
          )
        : 0;
      const net = Math.max(
        0,
        Math.floor((Date.now() - startMs) / 1000) - breakSec - activeBreakSec
      );
      setElapsedSeconds(net);
    };

    compute();
    const timer = setInterval(compute, 1000);
    return () => clearInterval(timer);
  }, [myTodayRecord]);

  async function handleClockIn(mode: "present" | "remote", notes?: string) {
    setBusy(true);
    try {
      const timezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Colombo";
      await clockIn({ mode, notes, timezone });
      toast.success(
        mode === "remote" ? "Clocked in remotely." : "Clocked in for today."
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not clock in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleClockOut(notes?: string) {
    if (!myTodayRecord) return;
    setBusy(true);
    try {
      await clockOut(myTodayRecord.id, notes);
      toast.success("Clocked out. Daily hours saved.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not clock out.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleBreak() {
    if (!myTodayRecord) return;
    setBusy(true);
    try {
      if (isOnBreak) {
        await endBreak(myTodayRecord.id);
        toast.success("Break ended.");
      } else {
        await startBreak(myTodayRecord.id);
        toast.success("Break started.");
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Could not update break status."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestCorrection(recordId: string, note: string) {
    setBusy(true);
    try {
      await submitAttendanceCorrection(recordId, note);
      toast.success("Correction request submitted.");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Could not submit correction."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewCorrection(
    recordId: string,
    decision: "approved" | "rejected"
  ) {
    setBusy(true);
    try {
      await reviewAttendanceCorrection(recordId, decision);
      toast.success(
        decision === "approved"
          ? "Correction approved."
          : "Correction rejected."
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Review failed.");
    } finally {
      setBusy(false);
    }
  }

  const hh = String(Math.floor(elapsedSeconds / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsedSeconds % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsedSeconds % 60).padStart(2, "0");

  return {
    busy,
    isClockedIn,
    isOnBreak,
    formattedElapsed: `${hh}:${mm}:${ss}`,
    handleClockIn,
    handleClockOut,
    handleToggleBreak,
    handleRequestCorrection,
    handleReviewCorrection,
  };
}
