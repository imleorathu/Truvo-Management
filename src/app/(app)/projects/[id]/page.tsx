import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { ProjectDetailsView, getProjectDetailData } from "@/modules/projects";

export const metadata: Metadata = {
  title: "Project details · TRUVO Workspace",
};

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await getWorkspaceContext();
  const data = await getProjectDetailData(ctx, id);

  if (!data) notFound();

  return <ProjectDetailsView data={data} activeTab={sp.tab ?? "overview"} />;
}
