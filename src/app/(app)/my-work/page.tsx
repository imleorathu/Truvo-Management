import type { Metadata } from "next";
import {
  getWorkspaceContext,
  requireInternalAccess,
} from "@/services/supabase/workspace";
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
        description="Your personally assigned tasks, shared collaborators, checklist progress, and deadlines."
      />
      <MyWorkView initialTasks={tasks} />
    </div>
  );
}
