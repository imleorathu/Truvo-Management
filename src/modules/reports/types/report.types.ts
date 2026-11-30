export type ReportTab =
  | "projects"
  | "attendance"
  | "work_logs"
  | "employees"
  | "clients"
  | "campaigns"
  | "financials";

export type ReportsPayload = {
  projects: { id: string; title: string; status: string; budget: number; due_date: string | null }[];
  clients: { id: string; name: string; status: string; contract_value: number }[];
  campaigns: { id: string; name: string; status: string; budget: number; progress: number }[];
  invoices: { id: string; invoice_number: string; amount: number; status: string }[];
  expenses: { id: string; category: string; amount: number }[];
  tasks: { id: string; status: string; due_date: string | null; assignee_id: string | null }[];
  members: { id: string; name: string }[];
  attendance: {
    id: string;
    work_date: string;
    user_name: string;
    status: string;
    worked_minutes: number;
    is_late: boolean;
  }[];
  workLogs: {
    id: string;
    work_date: string;
    user_name: string;
    description: string | null;
    duration_minutes: number;
    billable: boolean;
  }[];
};
