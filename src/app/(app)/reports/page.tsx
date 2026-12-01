import type { Metadata } from "next";
import { getWorkspaceContext, requireInternalAccess } from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { ReportsView, getReportsPageData } from "@/modules/reports";

export const metadata: Metadata = {
  title: "Reports · TRUVO Workspace",
};

export default async function ReportsPage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  const data = await getReportsPageData(ctx);

  return (
    <div>
      <PageHeading
        title="Reports and analytics"
        description="Operational, attendance, work-log, delivery, campaign, and financial reporting with CSV export."
      />
      <ReportsView data={data} />
    </div>
  );
}
