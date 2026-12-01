import type { Metadata } from "next";
import { getWorkspaceContext, requireInternalAccess } from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { AttendanceView, getAttendancePageData } from "@/modules/attendance";

export const metadata: Metadata = {
  title: "Attendance · TRUVO Workspace",
};

export default async function AttendancePage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  const data = await getAttendancePageData(ctx);

  return (
    <div>
      <PageHeading
        title="Attendance"
        description="Daily clock-in, clock-out, break tracking, late detection, and attendance correction approvals."
      />
      <AttendanceView data={data} />
    </div>
  );
}
