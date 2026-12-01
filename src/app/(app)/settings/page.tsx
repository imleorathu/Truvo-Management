import type { Metadata } from "next";
import { getWorkspaceContext, requireInternalAccess } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { SettingsView, getSettingsPageData } from "@/modules/settings";

export const metadata: Metadata = {
  title: "Settings · TRUVO Workspace",
};

export default async function SettingsPage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  requirePermission(ctx, "settings.manage");
  const data = await getSettingsPageData(ctx);

  return (
    <div>
      <PageHeading
        title="Settings"
        description="Workspace configuration, member roles, TRUVO brand tokens, security, and integrations."
      />
      <SettingsView data={data} />
    </div>
  );
}
