import type { Metadata } from "next";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { TasksView, getTasksPageData } from "@/modules/tasks";

export const metadata: Metadata = {
  title: "Tasks · TRUVO Workspace",
};

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "tasks.view");
  const data = await getTasksPageData(ctx);

  return (
    <div>
      <PageHeading
        title="Tasks"
        description="Drag-and-drop Kanban board, list and table views, checklists, reviewers, and team comments."
      />
      <TasksView
        tasks={data.tasks}
        projects={data.projects}
        members={data.members}
        checklists={data.checklists}
        checklistCompletions={data.checklistCompletions}
        checklistComments={data.checklistComments}
        comments={data.comments}
        openNewDefault={sp.new === "1"}
      />
    </div>
  );
}
