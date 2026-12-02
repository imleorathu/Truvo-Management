import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/services/supabase/server";
import type { WorkspaceContext } from "@/types";
import type { ReportsPayload } from "../types/report.types";

type MemberJoin = {
  user_id: string;
  role: string;
  profiles: { full_name: string | null } | null;
};

type AttendanceJoin = {
  id: string;
  work_date: string;
  status: string;
  worked_minutes: number;
  is_late: boolean;
  profiles: { full_name: string | null } | null;
};

type TimeEntryJoin = {
  id: string;
  work_date: string;
  description: string | null;
  duration_minutes: number;
  billable: boolean;
  profiles: { full_name: string | null } | null;
};

export async function getReportsPageData(
  ctx: WorkspaceContext,
): Promise<ReportsPayload> {
  const supabase = await createClient();

  const [
    projectsRes,
    clientsRes,
    campaignsRes,
    invoicesRes,
    expensesRes,
    tasksRes,
    membersRes,
    attendanceRes,
    workLogsRes,
  ] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("projects")
        .select("id, title, status, budget, due_date")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("clients")
        .select("id, name, status, contract_value")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("campaigns")
        .select("id, name, status, budget, progress")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("invoices")
        .select("id, invoice_number, amount, status")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("expenses")
        .select("id, category, amount")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("tasks")
        .select("id, status, due_date, assignee_id")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("memberships")
        .select("user_id, role, profiles(full_name)")
        .eq("organization_id", ctx.organizationId),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("attendance_records")
        .select(
          "id, work_date, status, worked_minutes, is_late, profiles!attendance_records_user_id_fkey(full_name)",
        )
        .eq("organization_id", ctx.organizationId)
        .order("work_date", { ascending: false })
        .limit(150),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("time_entries")
        .select(
          "id, work_date, description, duration_minutes, billable, profiles(full_name)",
        )
        .eq("organization_id", ctx.organizationId)
        .order("work_date", { ascending: false })
        .limit(150),
    ),
  ]);

  return {
    projects: (projectsRes.data ?? []).map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      budget: Number(p.budget ?? 0),
      due_date: p.due_date,
    })),
    clients: (clientsRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      contract_value: Number(c.contract_value ?? 0),
    })),
    campaigns: (campaignsRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      budget: Number(c.budget ?? 0),
      progress: Number(c.progress ?? 0),
    })),
    invoices: (invoicesRes.data ?? []).map((i) => ({
      id: i.id,
      invoice_number: i.invoice_number,
      amount: Number(i.amount ?? 0),
      status: i.status,
    })),
    expenses: (expensesRes.data ?? []).map((e) => ({
      id: e.id,
      category: e.category,
      amount: Number(e.amount ?? 0),
    })),
    tasks: (tasksRes.data ?? []) as ReportsPayload["tasks"],
    members: ((membersRes.data ?? []) as unknown as MemberJoin[])
      .filter((m) => m.role !== "client")
      .map((m) => ({
        id: m.user_id,
        name: m.profiles?.full_name ?? "Team member",
      })),
    attendance: ((attendanceRes.data ?? []) as unknown as AttendanceJoin[]).map(
      (a) => ({
        id: a.id,
        work_date: a.work_date,
        user_name: a.profiles?.full_name ?? "Team member",
        status: a.status,
        worked_minutes: Number(a.worked_minutes ?? 0),
        is_late: Boolean(a.is_late),
      }),
    ),
    workLogs: ((workLogsRes.data ?? []) as unknown as TimeEntryJoin[]).map(
      (w) => ({
        id: w.id,
        work_date: w.work_date,
        user_name: w.profiles?.full_name ?? "Team member",
        description: w.description,
        duration_minutes: Number(w.duration_minutes ?? 0),
        billable: Boolean(w.billable),
      }),
    ),
  };
}
