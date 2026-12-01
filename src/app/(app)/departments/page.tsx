import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { hasPermission, requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import {
  DepartmentsView,
  type DepartmentListItem,
} from "@/modules/departments/components/DepartmentsView";

export default async function DepartmentsPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "departments.view");
  const supabase = await createClient();

  const [deptsRes, membersRes, profilesRes] = await Promise.all([
    supabase
      .from("departments")
      .select("id, name, description, lead_id, profiles(full_name)")
      .eq("organization_id", ctx.organizationId)
      .order("name"),
    supabase
      .from("memberships")
      .select("user_id, role, profiles(full_name)")
      .eq("organization_id", ctx.organizationId),
    supabase.from("profiles").select("id, department_id"),
  ]);

  type MemberJoin = {
    user_id: string;
    role: string;
    profiles: { full_name: string | null } | null;
  };
  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team Member",
    }));

  const countByDept = new Map<string, number>();
  for (const p of profilesRes.data ?? []) {
    if (p.department_id) {
      countByDept.set(
        String(p.department_id),
        (countByDept.get(String(p.department_id)) ?? 0) + 1
      );
    }
  }

  const departments: DepartmentListItem[] = (deptsRes.data ?? []).map((d) => ({
    id: String(d.id),
    name: String(d.name),
    description: d.description ? String(d.description) : null,
    lead_id: d.lead_id ? String(d.lead_id) : null,
    lead_name:
      (d.profiles as { full_name?: string } | null)?.full_name ?? null,
    member_count: countByDept.get(String(d.id)) ?? 0,
  }));

  const canManage = hasPermission(ctx.permissions, "departments.manage");

  return (
    <div className="space-y-6">
      <PageHeading
        title="Departments"
        description="Organize TRUVO teams into Creative, Performance Marketing, Strategy, Production, and Tech units."
      />
      <DepartmentsView
        initialDepartments={departments}
        members={members}
        canManage={canManage}
      />
    </div>
  );
}
