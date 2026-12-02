import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";

export default async function NotFound() {
  const ctx = await getOptionalWorkspaceContext();
  const dashboardHref = !ctx
    ? "/login"
    : ctx.role === "client"
      ? "/portal"
      : "/dashboard";
  const dashboardLabel = !ctx ? "Back to Login" : "Back to Dashboard";

  return (
    <AccessDeniedView
      code="404"
      dashboardHref={dashboardHref}
      dashboardLabel={dashboardLabel}
    />
  );
}
