import "server-only";
import { createClient } from "@/services/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import { hasPermission } from "@/lib/rbac/permissions";
import type { WorkspaceContext } from "@/types";
import type { Department, DepartmentMember } from "../types/department.types";
import {
  canManageDepartment,
  isDepartmentAdministrator,
} from "./department-policy";

export async function loadDepartments(ctx: WorkspaceContext, id?: string) {
  if (
    !hasPermission(ctx.permissions, "departments.view") ||
    ctx.roles.includes("client")
  )
    throw new Error("Department access denied.");
  const db = await createClient();
  let query = db
    .from("departments")
    .select("id,name,description,lead_id,status,created_at")
    .eq("organization_id", ctx.organizationId)
    .order("name");
  if (id) query = query.eq("id", id);
  const result = await query;
  if (result.error)
    throw new Error("Unable to load departments. Please retry.");
  const departments = result.data ?? [];
  const memberships = await db
    .from("memberships")
    .select(
      "user_id,role,department_id,department_joined_at,profiles(full_name,avatar_url,job_title,deleted_at)",
    )
    .eq("organization_id", ctx.organizationId);
  if (memberships.error)
    throw new Error("Unable to load department members. Please retry.");
  type Row = {
    user_id: string;
    role: string;
    department_id: string | null;
    department_joined_at: string | null;
    profiles: {
      full_name: string | null;
      avatar_url: string | null;
      job_title: string | null;
      deleted_at: string | null;
    } | null;
  };
  const rows = memberships.data as unknown as Row[];
  // Email is only fetched server-side and only returned for visible departments or eligible assignments.
  const emails = new Map<string, string>();
  const admin = createAdminClient();
  const eligible = rows.filter(
    (m) => m.role !== "client" && m.profiles && !m.profiles.deleted_at,
  );
  const canSelect =
    isDepartmentAdministrator(ctx.roles) ||
    departments.some((d) =>
      canManageDepartment(ctx.roles, ctx.user.id, d.lead_id),
    );
  const visibleIds = new Set(departments.map((d) => d.id));
  const emailIds = eligible.filter(
    (m) => canSelect || (m.department_id && visibleIds.has(m.department_id)),
  );
  // Bound concurrency without listing every auth account in unrelated organizations.
  for (let i = 0; i < emailIds.length; i += 10) {
    await Promise.all(
      emailIds.slice(i, i + 10).map(async (m) => {
        const { data, error } = await admin.auth.admin.getUserById(m.user_id);
        if (error)
          throw new Error(
            "Unable to load member contact information. Please retry.",
          );
        emails.set(m.user_id, data.user?.email ?? "");
      }),
    );
  }
  const members: DepartmentMember[] = eligible.map((m) => ({
    id: m.user_id,
    name: m.profiles?.full_name ?? "Team Member",
    email: emails.get(m.user_id) ?? "",
    avatar_url: m.profiles?.avatar_url ?? null,
    role: m.role,
    designation: m.profiles?.job_title ?? null,
    department_id: m.department_id,
    department_name:
      departments.find((d) => d.id === m.department_id)?.name ??
      (m.department_id ? "Another department" : null),
    joined_at: m.department_joined_at,
    active: true,
  }));
  return {
    departments: departments.map((d): Department => {
      const assigned = members.filter((m) => m.department_id === d.id);
      return {
        ...d,
        status: d.status as Department["status"],
        lead_name: members.find((m) => m.id === d.lead_id)?.name ?? null,
        members: assigned,
        member_count: assigned.length,
        active_member_count: assigned.filter((m) => m.active).length,
        can_manage: canManageDepartment(ctx.roles, ctx.user.id, d.lead_id),
      };
    }),
    members: canSelect ? members : [],
    canCreate: isDepartmentAdministrator(ctx.roles),
  };
}
