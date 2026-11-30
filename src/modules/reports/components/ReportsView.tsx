"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button, Card, StatusPill } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { formatCurrency, formatMinutes } from "@/utils";
import type { ReportsPayload, ReportTab } from "../types/report.types";

export function ReportsView({ data }: { data: ReportsPayload }) {
  const [tab, setTab] = useState<ReportTab>("projects");

  const today = new Date().toISOString().slice(0, 10);
  const completedTasks = data.tasks.filter((t) => t.status === "completed").length;
  const overdueTasks = data.tasks.filter(
    (t) => t.due_date && t.due_date < today && t.status !== "completed"
  ).length;
  const totalBilled = data.invoices.reduce((a, i) => a + i.amount, 0);
  const totalCollected = data.invoices
    .filter((i) => i.status === "paid")
    .reduce((a, i) => a + i.amount, 0);
  const totalExpenses = data.expenses.reduce((a, e) => a + e.amount, 0);
  const totalLoggedMin = data.workLogs.reduce((a, w) => a + w.duration_minutes, 0);

  function exportCsv() {
    let headers: string[] = [];
    let rows: string[][] = [];
    if (tab === "projects") {
      headers = ["Project", "Status", "Budget", "Due Date"];
      rows = data.projects.map((p) => [p.title, p.status, String(p.budget), p.due_date ?? ""]);
    } else if (tab === "attendance") {
      headers = ["Date", "Member", "Status", "Worked Minutes", "Late"];
      rows = data.attendance.map((a) => [
        a.work_date,
        a.user_name,
        a.status,
        String(a.worked_minutes),
        a.is_late ? "Yes" : "No",
      ]);
    } else if (tab === "work_logs") {
      headers = ["Date", "Member", "Description", "Minutes", "Billable"];
      rows = data.workLogs.map((w) => [
        w.work_date,
        w.user_name,
        w.description ?? "",
        String(w.duration_minutes),
        w.billable ? "Yes" : "No",
      ]);
    } else if (tab === "clients") {
      headers = ["Client", "Status", "Contract Value"];
      rows = data.clients.map((c) => [c.name, c.status, String(c.contract_value)]);
    } else if (tab === "campaigns") {
      headers = ["Campaign", "Status", "Budget", "Progress %"];
      rows = data.campaigns.map((c) => [c.name, c.status, String(c.budget), String(c.progress)]);
    } else if (tab === "financials") {
      headers = ["Invoice", "Status", "Amount"];
      rows = data.invoices.map((i) => [i.invoice_number, i.status, String(i.amount)]);
    } else {
      headers = ["Employee", "Assigned Tasks", "Completed Tasks"];
      rows = data.members.map((m) => [
        m.name,
        String(data.tasks.filter((t) => t.assignee_id === m.id).length),
        String(
          data.tasks.filter((t) => t.assignee_id === m.id && t.status === "completed").length
        ),
      ]);
    }
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `truvo-${tab}-report-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Task completion"
          value={`${data.tasks.length ? Math.round((completedTasks / data.tasks.length) * 100) : 0}%`}
          detail={`${overdueTasks} overdue tasks`}
          accent
        />
        <StatCard
          label="Collected revenue"
          value={formatCurrency(totalCollected)}
          detail={`${formatCurrency(totalBilled)} total billed`}
        />
        <StatCard
          label="Operating margin"
          value={formatCurrency(totalCollected - totalExpenses)}
          detail={`${formatCurrency(totalExpenses)} recorded expenses`}
        />
        <StatCard
          label="Logged work hours"
          value={formatMinutes(totalLoggedMin)}
          detail={`${data.attendance.length} attendance shifts`}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          id="reports-tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: "projects", label: "Projects" },
            { value: "attendance", label: "Attendance" },
            { value: "work_logs", label: "Work logs" },
            { value: "employees", label: "Team" },
            { value: "clients", label: "Clients" },
            { value: "campaigns", label: "Campaigns" },
            { value: "financials", label: "Financials" },
          ]}
        />
        <Button size="sm" variant="secondary" onClick={exportCsv}>
          <Download size={14} /> Export CSV
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="divide-y divide-line">
          {tab === "projects" &&
            (data.projects.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">No project records yet.</div>
            ) : (
              data.projects.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <div>
                    <div className="font-medium text-ink">{p.title}</div>
                    <div className="font-mono text-[12px] text-muted">Due {p.due_date ?? "—"}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[12px] text-ink">{formatCurrency(p.budget)}</span>
                    <StatusPill value={p.status} />
                  </div>
                </div>
              ))
            ))}

          {tab === "attendance" &&
            (data.attendance.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">No attendance records yet.</div>
            ) : (
              data.attendance.map((a) => (
                <div key={a.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <div>
                    <div className="font-medium text-ink">{a.user_name}</div>
                    <div className="font-mono text-[12px] text-muted">{a.work_date}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[12px] text-ink">
                      {formatMinutes(a.worked_minutes)}
                    </span>
                    <StatusPill value={a.status} />
                  </div>
                </div>
              ))
            ))}

          {tab === "work_logs" &&
            (data.workLogs.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">No work log entries yet.</div>
            ) : (
              data.workLogs.map((w) => (
                <div key={w.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <div>
                    <div className="font-medium text-ink">{w.description ?? "Work session"}</div>
                    <div className="text-[12px] text-muted">
                      {w.user_name} · <span className="font-mono">{w.work_date}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[12px] text-ink">
                      {formatMinutes(w.duration_minutes)}
                    </span>
                    <StatusPill value={w.billable ? "active" : "inactive"} />
                  </div>
                </div>
              ))
            ))}

          {tab === "clients" &&
            (data.clients.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">No clients yet.</div>
            ) : (
              data.clients.map((c) => (
                <div key={c.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <span className="font-medium text-ink">{c.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[12px] text-ink">
                      {formatCurrency(c.contract_value)}
                    </span>
                    <StatusPill value={c.status} />
                  </div>
                </div>
              ))
            ))}

          {tab === "campaigns" &&
            (data.campaigns.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">No campaigns yet.</div>
            ) : (
              data.campaigns.map((c) => (
                <div key={c.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <div>
                    <div className="font-medium text-ink">{c.name}</div>
                    <div className="font-mono text-[12px] text-muted">Progress: {c.progress}%</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[12px] text-ink">
                      {formatCurrency(c.budget)}
                    </span>
                    <StatusPill value={c.status} />
                  </div>
                </div>
              ))
            ))}

          {tab === "employees" &&
            data.members.map((m) => {
              const assigned = data.tasks.filter((t) => t.assignee_id === m.id).length;
              const done = data.tasks.filter(
                (t) => t.assignee_id === m.id && t.status === "completed"
              ).length;
              const rate = assigned ? Math.round((done / assigned) * 100) : 0;
              return (
                <div key={m.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <span className="font-medium text-ink">{m.name}</span>
                  <span className="font-mono text-[12px] text-muted">
                    {done}/{assigned} tasks completed ({rate}%)
                  </span>
                </div>
              );
            })}

          {tab === "financials" &&
            (data.invoices.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No financial transactions yet.
              </div>
            ) : (
              data.invoices.map((i) => (
                <div key={i.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                  <span className="font-mono font-medium text-ink">{i.invoice_number}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[12px] text-ink">{formatCurrency(i.amount)}</span>
                    <StatusPill value={i.status} />
                  </div>
                </div>
              ))
            ))}
        </div>
      </Card>
    </div>
  );
}
