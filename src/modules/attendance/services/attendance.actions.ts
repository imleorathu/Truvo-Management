"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/services/supabase/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { getLocalHourMinute, getLocalWorkDate } from "@/utils";
import { clockInSchema, correctionSchema } from "../schemas/attendance.schema";

const LATE_CUTOFF_HOUR = 9;
const LATE_CUTOFF_MINUTE = 15;

export async function clockIn(input?: { mode?: "present" | "remote"; notes?: string; timezone?: string }) {
  const ctx = await getWorkspaceContext();
  const parsed = clockInSchema.parse(input ?? {});
  const supabase = await createClient();

  const now = new Date();
  const workDate = getLocalWorkDate(parsed.timezone, now);

  // Prevent duplicate clock-in for the same day
  const { data: existing } = await supabase
    .from("attendance_records")
    .select("id, clock_out_at")
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .eq("work_date", workDate)
    .maybeSingle();

  if (existing) {
    throw new Error("You have already clocked in for today.");
  }

  const { hour, minute } = getLocalHourMinute(parsed.timezone, now);
  const isLate =
    hour > LATE_CUTOFF_HOUR ||
    (hour === LATE_CUTOFF_HOUR && minute > LATE_CUTOFF_MINUTE);

  const status = parsed.mode === "remote" ? "remote" : isLate ? "late" : "present";

  const { error } = await supabase.from("attendance_records").insert({
    organization_id: ctx.organizationId,
    user_id: ctx.user.id,
    work_date: workDate,
    clock_in_at: now.toISOString(),
    status,
    is_late: isLate,
    timezone: parsed.timezone,
    notes: parsed.notes || null,
    approval_status: "approved",
  });

  if (error) {
    if (error.code === "23505") {
      throw new Error("You have already clocked in for today.");
    }
    throw new Error(error.message);
  }

  await supabase.from("activity_logs").insert({
    organization_id: ctx.organizationId,
    actor_id: ctx.user.id,
    action: "attendance.clock_in",
    entity_type: "attendance_records",
    summary: `${ctx.user.fullName} clocked in (${status})`,
  });

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
}

export async function startBreak(recordId: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: rec } = await supabase
    .from("attendance_records")
    .select("id, clock_out_at, break_started_at")
    .eq("id", recordId)
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!rec) throw new Error("Attendance record not found.");
  if (rec.clock_out_at) throw new Error("Cannot start a break after clocking out.");
  if (rec.break_started_at) throw new Error("Break is already running.");

  const { error } = await supabase
    .from("attendance_records")
    .update({ break_started_at: new Date().toISOString() })
    .eq("id", recordId)
    .eq("organization_id", ctx.organizationId);

  if (error) throw new Error(error.message);
  revalidatePath("/attendance");
}

export async function endBreak(recordId: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: rec } = await supabase
    .from("attendance_records")
    .select("id, break_started_at, break_minutes")
    .eq("id", recordId)
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!rec || !rec.break_started_at) throw new Error("No active break found.");

  const addedBreakMin = Math.max(
    1,
    Math.round((Date.now() - new Date(rec.break_started_at).getTime()) / 60000)
  );

  const { error } = await supabase
    .from("attendance_records")
    .update({
      break_started_at: null,
      break_minutes: Number(rec.break_minutes ?? 0) + addedBreakMin,
    })
    .eq("id", recordId)
    .eq("organization_id", ctx.organizationId);

  if (error) throw new Error(error.message);
  revalidatePath("/attendance");
}

export async function clockOut(recordId: string, notes?: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: rec } = await supabase
    .from("attendance_records")
    .select("id, clock_in_at, clock_out_at, break_started_at, break_minutes, notes, status")
    .eq("id", recordId)
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!rec) throw new Error("Active attendance session not found.");
  if (rec.clock_out_at) throw new Error("You have already clocked out for today.");

  const now = new Date();
  let totalBreakMinutes = Number(rec.break_minutes ?? 0);
  if (rec.break_started_at) {
    totalBreakMinutes += Math.max(
      1,
      Math.round((now.getTime() - new Date(rec.break_started_at).getTime()) / 60000)
    );
  }

  const grossMinutes = Math.max(
    1,
    Math.round((now.getTime() - new Date(rec.clock_in_at).getTime()) / 60000)
  );
  const workedMinutes = Math.max(1, grossMinutes - totalBreakMinutes);
  const nextStatus = workedMinutes < 240 && rec.status === "present" ? "half_day" : rec.status;

  const { error } = await supabase
    .from("attendance_records")
    .update({
      clock_out_at: now.toISOString(),
      break_started_at: null,
      break_minutes: totalBreakMinutes,
      worked_minutes: workedMinutes,
      status: nextStatus,
      notes: notes?.trim() ? notes.trim() : rec.notes,
    })
    .eq("id", recordId)
    .eq("organization_id", ctx.organizationId);

  if (error) throw new Error(error.message);

  await supabase.from("activity_logs").insert({
    organization_id: ctx.organizationId,
    actor_id: ctx.user.id,
    action: "attendance.clock_out",
    entity_type: "attendance_records",
    entity_id: recordId,
    summary: `${ctx.user.fullName} clocked out (${Math.round(workedMinutes / 6) / 10}h worked)`,
  });

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
}

export async function submitAttendanceCorrection(recordId: string, correctionNote: string) {
  const ctx = await getWorkspaceContext();
  const parsed = correctionSchema.parse({ recordId, correctionNote });
  const supabase = await createClient();

  const { error } = await supabase
    .from("attendance_records")
    .update({
      correction_note: parsed.correctionNote,
      approval_status: "pending_correction",
    })
    .eq("id", parsed.recordId)
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id);

  if (error) throw new Error(error.message);
  revalidatePath("/attendance");
}

export async function reviewAttendanceCorrection(
  recordId: string,
  decision: "approved" | "rejected"
) {
  const ctx = await getWorkspaceContext();
  if (!["owner", "admin", "department_manager", "project_manager"].includes(ctx.role)) {
    throw new Error("Only workspace managers or admins can review attendance corrections.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("attendance_records")
    .update({
      approval_status: decision,
      approved_by: ctx.user.id,
    })
    .eq("id", recordId)
    .eq("organization_id", ctx.organizationId);

  if (error) throw new Error(error.message);
  revalidatePath("/attendance");
}
