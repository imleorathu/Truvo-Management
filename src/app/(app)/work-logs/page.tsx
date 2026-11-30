import type { Metadata } from "next";
import { getWorkspaceContext, requireInternalAccess } from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { WorkLogsView, getWorkLogsPageData } from "@/modules/work-logs";

export const metadata: Metadata = {
  title: "Work logs · TRUVO Workspace",
};

export default async function WorkLogsPage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  const data = await getWorkLogsPageData(ctx);

  return (
    <div>
      <PageHeading
        title="Work logs"
        description="Live task timers, manual work entries, weekly timesheet breakdown, and billable tracking."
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
