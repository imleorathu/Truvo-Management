import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { ContentCalendarClient } from "@/components/content-calendar-client";

export default async function ContentCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "creative.view");
  const supabase = await createClient();

  const [itemsRes, clientsRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("content_items")
        .select(
          "id, title, content_type, platform, status, publish_date, caption, hashtags",
        )
        .eq("organization_id", ctx.organizationId)
        .order("publish_date", { ascending: true }),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("clients")
        .select("id, name")
        .eq("organization_id", ctx.organizationId)
        .order("name"),
    ),
  ]);

  return (
    <div>
      <PageHeading
        title="Content Calendar"
        description="Visual publishing schedule across Instagram, TikTok, Facebook, LinkedIn, YouTube, and web channels."
      />
      <ContentCalendarClient
        items={(itemsRes.data ?? []) as never[]}
        clients={(clientsRes.data ?? []) as { id: string; name: string }[]}
        openNewDefault={sp.new === "1"}
      />
    </div>
  );
}
