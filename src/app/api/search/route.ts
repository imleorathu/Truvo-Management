import { NextResponse } from "next/server";
import { createClient } from "@/services/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ results: [] }, { status: 401 });
  }

  const { data: membership } = await supabase
    .from("memberships")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!membership?.organization_id) {
    return NextResponse.json({ results: [] }, { status: 403 });
  }

  const orgId = membership.organization_id;
  const { searchParams } = new URL(request.url);
  // Strip PostgREST filter metacharacters (, . ( ) \ % _) to prevent .or() filter injection
  const rawQ = (searchParams.get("q") ?? "").trim().slice(0, 80);
  const safeQ = rawQ.replace(/[,()\\*%_]/g, " ").trim();
  if (safeQ.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const pattern = `%${safeQ}%`;

  const [projects, tasks, clients, campaigns, files, articles] =
    await Promise.all([
      supabase
        .from("projects")
        .select("id, title, status")
        .eq("organization_id", orgId)
        .ilike("title", pattern)
        .limit(5),
      supabase
        .from("tasks")
        .select("id, title, status")
        .eq("organization_id", orgId)
        .ilike("title", pattern)
        .limit(5),
      supabase
        .from("clients")
        .select("id, name, company, status")
        .eq("organization_id", orgId)
        .or(`name.ilike.${pattern},company.ilike.${pattern}`)
        .limit(5),
      supabase
        .from("campaigns")
        .select("id, name, status")
        .eq("organization_id", orgId)
        .ilike("name", pattern)
        .limit(5),
      supabase
        .from("project_files")
        .select("id, file_name, folder")
        .eq("organization_id", orgId)
        .ilike("file_name", pattern)
        .limit(5),
      supabase
        .from("knowledge_articles")
        .select("id, title, category")
        .eq("organization_id", orgId)
        .ilike("title", pattern)
        .limit(5),
    ]);

  const results = [
    ...(projects.data ?? []).map((r) => ({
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
    ...(files.data ?? []).map((r) => ({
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

  return NextResponse.json({ results });
}
