import type { Metadata } from "next";
import { getWorkspaceContext, requireInternalAccess } from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { MyWorkView, getMyWorkTasks } from "@/modules/my-work";

export const metadata: Metadata = {
  title: "My Work · TRUVO Workspace",
};

export default async function MyWorkPage() {
  const ctx = await getWorkspaceContext();
  requireInternalAccess(ctx);
  const tasks = await getMyWorkTasks(ctx);

  return (
    <div className="space-y-6">
      <PageHeading
        title="My Work"
        description="Open your assigned tasks, complete checklist items with work notes, track progress, and mark finished tasks completed."
      />
      <MyWorkView initialTasks={tasks} />
    </div>
  );
}
