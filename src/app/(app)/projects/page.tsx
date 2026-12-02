import type { Metadata } from "next";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { ProjectsView, getProjectsPageData } from "@/modules/projects";

export const metadata: Metadata = {
  title: "Projects · TRUVO Workspace",
};

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "projects.view");
  const data = await getProjectsPageData(ctx);

  return (
    <div>
      <PageHeading
        title="Projects"
        description="Coordinate agency delivery across Kanban, List, Table, Calendar, and Gantt timeline views."
      />
      <ProjectsView
        projects={data.projects}
        clients={data.clients}
        departments={data.departments}
        members={data.members}
        templates={data.templates}
        canCreateProject={data.canCreateProject}
        canViewFinancials={data.canViewFinancials}
        openNewDefault={sp.new === "1"}
      />
    </div>
  );
}
