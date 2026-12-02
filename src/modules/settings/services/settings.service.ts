import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/services/supabase/server";
import type { WorkspaceContext } from "@/types";
import type {
  SettingsIntegrationRow,
  SettingsMemberRow,
  SettingsPageData,
} from "../types/settings.types";

type MemberJoin = {
  id: string;
  user_id: string;
  role: string;
  profiles: { full_name: string | null; job_title: string | null } | null;
};

export async function getSettingsPageData(
  ctx: WorkspaceContext,
): Promise<SettingsPageData> {
  const supabase = await createClient();

  const [membersRes, integrationsRes, deptsRes, projectsRes, clientsRes] =
    await Promise.all([
      readOrganizationRows(
        ctx,
        supabase
          .from("memberships")
          .select("id, user_id, role, profiles(full_name, job_title)")
          .eq("organization_id", ctx.organizationId)
          .order("created_at"),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("integrations")
          .select("id, provider, status, updated_at")
          .eq("organization_id", ctx.organizationId)
          .order("provider"),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("departments")
          .select("id, name")
          .is("archived_at", null)
          .eq("organization_id", ctx.organizationId)
          .order("name")
          .limit(50),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("projects")
          .select("id, name")
          .eq("organization_id", ctx.organizationId)
          .order("name")
          .limit(100),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("clients")
          .select("id, name")
          .eq("organization_id", ctx.organizationId)
          .order("name")
          .limit(100),
      ),
    ]);

  const members: SettingsMemberRow[] = (
    (membersRes.data ?? []) as unknown as MemberJoin[]
  ).map((m) => ({
    id: m.id,
    user_id: m.user_id,
    role: m.role,
    full_name: m.profiles?.full_name ?? "Workspace member",
    job_title: m.profiles?.job_title ?? null,
  }));

  return {
    organizationName: ctx.organizationName,
    role: ctx.role,
    isAdmin: ["owner", "admin"].includes(ctx.role),
    members,
    integrations: (integrationsRes.data ?? []) as SettingsIntegrationRow[],
    departments: (deptsRes.data ?? []) as { id: string; name: string }[],
    projects: (projectsRes.data ?? []) as { id: string; name: string }[],
    clients: (clientsRes.data ?? []) as { id: string; name: string }[],
  };
}
