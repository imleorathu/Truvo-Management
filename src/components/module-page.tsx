import { readOrganizationRows } from "@/services/supabase/organization-read";
import { hasOrganizationWideOwnerAccess } from "@/lib/rbac/organization-visibility";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import type { Permission } from "@/lib/rbac/permissions";
import { modules } from "@/lib/modules";
import { PageHeading } from "@/components/page-heading";
import { ModuleTable } from "@/components/module-table";
import { CreateRecordForm } from "@/components/create-record-form";

const SECTION_PERMISSIONS: Record<string, Permission> = {
  "my-work": "tasks.view",
  "brand-assets": "creative.view",
  "activity-logs": "activity.view",
};

export async function ModulePage({ section }: { section: string }) {
  const config = modules[section];
  if (!config) notFound();
  const ctx = await getWorkspaceContext();
  if (ctx.role === "client") {
    redirect("/portal");
  }
  const requiredPerm = SECTION_PERMISSIONS[section];
  if (requiredPerm) {
    requirePermission(ctx, requiredPerm);
  }
  const supabase = await createClient();

  let query = supabase
    .from(config.table)
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (config.filterByUser && !hasOrganizationWideOwnerAccess(ctx)) {
    query = query.eq("assignee_id", ctx.user.id);
  }

  const { data, error } = await readOrganizationRows(ctx, query);
  const rows = (data ?? []) as Record<string, unknown>[];

  return (
    <div className="space-y-5">
      <PageHeading title={config.title} description={config.description} />
      {!config.readOnly && (
        <CreateRecordForm section={section} fields={config.fields} />
      )}
      {error ? (
        <div className="rounded-xl border border-brand/40 bg-brand/10 p-4 text-sm text-ink">
          Unable to load records right now. Please refresh or contact your
          workspace administrator.
        </div>
      ) : (
        <ModuleTable
          columns={config.columns}
          rows={rows}
          empty={config.empty}
        />
      )}
    </div>
  );
}
