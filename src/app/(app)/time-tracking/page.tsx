import type { Metadata } from "next";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { WorkLogsView, getWorkLogsPageData } from "@/modules/work-logs";

export const metadata: Metadata = {
  title: "Time tracking · TRUVO Workspace",
};

export default async function TimeTrackingPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "worklogs.view");
  const data = await getWorkLogsPageData(ctx);

  return (
    <div>
      <PageHeading
        title="Work logs and timesheets"
        description="Live task timers, manual work entries, weekly timesheet breakdown, and manager approvals."
      />
      <WorkLogsView
        entries={data.entries}
        projects={data.projects}
        tasks={data.tasks}
        canApprove={data.canApprove}
      />
    </div>
  );
}
