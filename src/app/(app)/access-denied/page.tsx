import type { Metadata } from "next";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";

export const metadata: Metadata = {
  title: "Access Denied · TRUVO Workspace",
};

export default async function AccessDeniedPage() {
  const ctx = await getWorkspaceContext();
  const dashboardHref = ctx.role === "client" ? "/portal" : "/dashboard";

  return (
    <AccessDeniedView
      code="403"
      dashboardHref={dashboardHref}
      dashboardLabel="Back to Dashboard"
      compact
    />
  );
}
