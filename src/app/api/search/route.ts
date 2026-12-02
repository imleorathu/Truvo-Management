import { NextResponse } from "next/server";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { hasPermission } from "@/lib/rbac/permissions";

export async function GET(request: Request) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx) {
    return NextResponse.json({ results: [] }, { status: 401 });
  }
  if (ctx.role === "client") {
    return NextResponse.json({ results: [], error: "Forbidden." }, { status: 403 });
  }

  const orgId = ctx.organizationId;
  const { searchParams } = new URL(request.url);
  // Strip PostgREST filter metacharacters (, . ( ) \ % _) to prevent .or() filter injection
  const rawQ = (searchParams.get("q") ?? "").trim().slice(0, 80);
  const safeQ = rawQ.replace(/[,()\\*%_]/g, " ").trim();
  if (safeQ.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const supabase = await createClient();
  const pattern = `%${safeQ}%`;
  const empty = Promise.resolve({ data: [] as Record<string, unknown>[] });

  const canProjects = hasPermission(ctx.permissions, "projects.view");
  const canTasks = hasPermission(ctx.permissions, "tasks.view");
  const canClients = hasPermission(ctx.permissions, "clients.view");
  const canCampaigns = hasPermission(ctx.permissions, "campaigns.view");
  const canFiles = hasPermission(ctx.permissions, "files.view");
  const canKnowledge = hasPermission(ctx.permissions, "knowledge.view");
  const isRestrictedRole = ctx.role === "member" || ctx.role === "freelancer";

  const [projects, tasks, clients, campaigns, files, articles, myProjectMembers] =
    await Promise.all([
      canProjects
        ? supabase
            .from("projects")
            .select("id, title, status, manager_id")
            .eq("organization_id", orgId)
            .ilike("title", pattern)
            .limit(8)
        : empty,
      canTasks
        ? supabase
            .from("tasks")
            .select("id, title, status")
            .eq("organization_id", orgId)
            .ilike("title", pattern)
            .limit(5)
        : empty,
      canClients
        ? supabase
            .from("clients")
            .select("id, name, company, status")
            .eq("organization_id", orgId)
            .or(`name.ilike.${pattern},company.ilike.${pattern}`)
            .limit(5)
        : empty,
      canCampaigns
        ? supabase
            .from("campaigns")
            .select("id, name, status")
            .eq("organization_id", orgId)
            .ilike("name", pattern)
            .limit(5)
        : empty,
      canFiles
        ? supabase
            .from("project_files")
            .select("id, file_name, folder, project_id, uploaded_by")
            .eq("organization_id", orgId)
            .ilike("file_name", pattern)
            .limit(8)
        : empty,
      canKnowledge
        ? supabase
            .from("knowledge_articles")
            .select("id, title, category")
            .eq("organization_id", orgId)
            .ilike("title", pattern)
            .limit(5)
        : empty,
      isRestrictedRole
        ? supabase
            .from("project_members")
            .select("project_id")
            .eq("organization_id", orgId)
            .eq("user_id", ctx.user.id)
        : Promise.resolve({ data: [] as { project_id: string }[] }),
    ]);

  const allowedProjectIds = new Set(
    (myProjectMembers.data ?? []).map((pm) => String(pm.project_id))
  );

  const visibleProjects = isRestrictedRole
    ? (projects.data ?? []).filter(
        (r) => allowedProjectIds.has(String(r.id)) || r.manager_id === ctx.user.id
      )
    : (projects.data ?? []);

  const visibleFiles = isRestrictedRole
    ? (files.data ?? []).filter(
        (r) =>
          r.uploaded_by === ctx.user.id ||
          (r.project_id && allowedProjectIds.has(String(r.project_id)))
      )
    : (files.data ?? []);

  const results = [
    ...visibleProjects.slice(0, 5).map((r) => ({
      id: r.id,
      type: "Project",
      title: r.title,
      subtitle: r.status,
      href: `/projects/${r.id}`,
    })),
    ...(tasks.data ?? []).map((r) => ({
      id: r.id,
      type: "Task",
      title: r.title,
      subtitle: r.status,
      href: "/tasks",
    })),
    ...(clients.data ?? []).map((r) => ({
      id: r.id,
      type: "Client",
      title: r.name,
      subtitle: r.company ?? r.status,
      href: `/clients/${r.id}`,
    })),
    ...(campaigns.data ?? []).map((r) => ({
      id: r.id,
      type: "Campaign",
      title: r.name,
      subtitle: r.status,
      href: "/campaigns",
    })),
    ...visibleFiles.slice(0, 5).map((r) => ({
      id: r.id,
      type: "File",
      title: r.file_name,
      subtitle: r.folder,
      href: "/files",
    })),
    ...(articles.data ?? []).map((r) => ({
      id: r.id,
      type: "Knowledge",
      title: r.title,
      subtitle: r.category,
      href: "/knowledge-base",
    })),
  ];

  return NextResponse.json(
    { results },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}
