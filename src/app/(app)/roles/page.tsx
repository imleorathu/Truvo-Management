import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { Card, StatusPill } from "@/components/ui";
import { ShieldCheck } from "lucide-react";

const MATRIX = [
  { role: "owner", label: "Owner / Super Admin", workspace: "Full", delivery: "Full", finance: "Full", admin: "Full", portal: "Full Preview" },
  { role: "admin", label: "Admin", workspace: "Full", delivery: "Full", finance: "Full", admin: "Full", portal: "Full Preview" },
  { role: "project_manager", label: "Project Manager", workspace: "Read", delivery: "Full", finance: "None", admin: "None", portal: "None" },
  { role: "department_manager", label: "Department Manager", workspace: "Read", delivery: "Full + Leave", finance: "None", admin: "None", portal: "None" },
  { role: "account_manager", label: "Account Manager", workspace: "Read", delivery: "Clients & Projects", finance: "None", admin: "None", portal: "None" },
  { role: "finance_manager", label: "Finance Manager", workspace: "Read", delivery: "Read/Edit", finance: "Invoices, Payments, Expenses", admin: "None", portal: "None" },
  { role: "member", label: "Team Member", workspace: "Read", delivery: "Tasks, Studio, Time", finance: "None", admin: "None", portal: "None" },
  { role: "freelancer", label: "Freelancer", workspace: "Read", delivery: "Tasks, Time, Files", finance: "None", admin: "None", portal: "None" },
  { role: "client", label: "Client", workspace: "Isolated", delivery: "Own Projects & Approvals", finance: "Own Invoices Only", admin: "None", portal: "Client Portal" },
];

export default async function RolesPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "roles.manage");

  return (
    <div className="space-y-6">
      <PageHeading
        title="Roles & Permissions"
        description="Permissions are enforced in PostgreSQL Row Level Security (RLS) policies — never on the frontend alone."
        action={<StatusPill value={ctx.role} />}
      />

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-brand/12 p-2.5 text-brand">
            <ShieldCheck size={18} />
          </div>
          <div className="text-xs leading-5 text-muted">
            <div className="text-sm font-medium text-ink">Database-Enforced Multi-Tenant Isolation</div>
            Every table in Supabase enforces <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">public.is_internal_org_member</code>,{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">public.has_org_role</code>, or{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">public.is_client_user</code>. Finance tables restrict access to{" "}
            <b className="text-ink">owner</b>, <b className="text-ink">admin</b>, and <b className="text-ink">finance_manager</b>. Client accounts are strictly isolated to their linked client ID.
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-surface-muted text-[12px] font-medium text-muted">
              <tr>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Workspace</th>
                <th className="px-5 py-3.5">Delivery & Ops</th>
                <th className="px-5 py-3.5">Finance & Billing</th>
                <th className="px-5 py-3.5">Administration</th>
                <th className="px-5 py-3.5">Client Portal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {MATRIX.map((row) => (
                <tr key={row.role} className="hover:bg-surface-muted/60">
                  <td className="px-5 py-3.5 font-bold text-ink">{row.label}</td>
                  <td className="px-5 py-3.5 text-muted">{row.workspace}</td>
                  <td className="px-5 py-3.5 text-ink">{row.delivery}</td>
                  <td className="px-5 py-3.5 text-ink">{row.finance}</td>
                  <td className="px-5 py-3.5 text-muted">{row.admin}</td>
                  <td className="px-5 py-3.5 text-muted">{row.portal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
