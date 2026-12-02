import { requirePermission } from "@/lib/rbac";
import { getWorkspaceContext } from "@/lib/workspace";
import { requireInternalAccess } from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { DepartmentsView } from "@/modules/departments/components/DepartmentsView";

export default async function DepartmentsPage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  requirePermission(ctx, "departments.view");
  return <div className="space-y-6"><PageHeading title="Departments" description="Organize departments and manage your assigned teams." /><DepartmentsView /></div>;
}
