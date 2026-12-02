import { readOrganizationRows } from "@/services/supabase/organization-read";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import {
  NINE_ROLE_DEFINITIONS,
  ROLE_PERMISSIONS,
  requirePermission,
} from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { Card, StatusPill } from "@/components/ui";

export default async function RolesPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "roles.manage");

  const supabase = await createClient();
  const { data: memberships } = await readOrganizationRows(
    ctx,
    supabase
      .from("memberships")
      .select("role")
      .eq("organization_id", ctx.organizationId),
  );

  const countByRole = new Map<string, number>();
  for (const m of memberships ?? []) {
    const r = String(m.role ?? "member");
    countByRole.set(r, (countByRole.get(r) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Roles & Permissions"
        description="Centralized 9-role RBAC matrix enforced across navigation, dashboard widgets, backend APIs, and PostgreSQL Row Level Security (RLS)."
        action={
          <div className="flex items-center gap-2">
            <StatusPill value={ctx.role} />
            <Link
              href="/users"
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-brand px-3.5 text-[13px] font-medium text-[#080808] hover:bg-brand-hover"
            >
              <Users size={14} /> Manage User Roles <ArrowUpRight size={13} />
            </Link>
          </div>
        }
      />

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-brand/12 p-2.5 text-brand">
            <ShieldCheck size={18} />
          </div>
          <div className="text-xs leading-5 text-muted">
            <div className="text-sm font-medium text-ink">
              Server-Side RBAC & Multi-Tenant Isolation
            </div>
            Every route, API endpoint, sidebar item, and dashboard widget is
            resolved from the server-side{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">
              resolvePermissionsForRoles()
            </code>{" "}
            engine and backed by PostgreSQL RLS policies (
            <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">
              can_access_task
            </code>
            ,{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">
              has_org_role
            </code>
            ,{" "}
            <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">
              is_client_user
            </code>
            ). Default-deny applies to all protected resources, and Owner-only
            safeguards prevent unauthorized privilege escalation.
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="bg-surface-muted text-[12px] font-medium text-muted">
              <tr>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Workspace</th>
                <th className="px-5 py-3.5">Delivery & Ops</th>
                <th className="px-5 py-3.5">Finance & Billing</th>
                <th className="px-5 py-3.5">Administration</th>
                <th className="px-5 py-3.5">Client Portal</th>
                <th className="px-5 py-3.5 text-right">Permissions</th>
                <th className="px-5 py-3.5 text-right">Users</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {NINE_ROLE_DEFINITIONS.map((row) => {
                const permCount = (ROLE_PERMISSIONS[row.role] ?? []).length;
                const userCount = countByRole.get(row.role) ?? 0;
                return (
                  <tr key={row.role} className="hover:bg-surface-muted/60">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-ink">{row.label}</div>
                      <div className="font-mono text-[10px] text-muted">
                        {row.role}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-muted">{row.workspace}</td>
                    <td className="px-5 py-3.5 text-ink">{row.delivery}</td>
                    <td className="px-5 py-3.5 text-ink">{row.finance}</td>
                    <td className="px-5 py-3.5 text-muted">{row.admin}</td>
                    <td className="px-5 py-3.5 text-muted">{row.portal}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-ink">
                      {permCount}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-medium text-brand">
                      {userCount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
