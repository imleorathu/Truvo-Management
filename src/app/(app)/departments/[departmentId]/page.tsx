import { requirePermission } from "@/lib/rbac";
import { getWorkspaceContext } from "@/lib/workspace";
import { requireInternalAccess } from "@/services/supabase/workspace";
import { DepartmentDetails } from "@/modules/departments/components/DepartmentDetails";

export default async function DepartmentPage({ params }: { params: Promise<{ departmentId: string }> }) {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  requirePermission(ctx, "departments.view");
  return <DepartmentDetails id={(await params).departmentId} canAssignManager={ctx.roles.some((r) => r === "owner" || r === "admin")} />;
}
