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
  ctx: WorkspaceContext
): Promise<SettingsPageData> {
  const supabase = await createClient();

  const [membersRes, integrationsRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("id, user_id, role, profiles(full_name, job_title)")
      .eq("organization_id", ctx.organizationId)
      .order("created_at"),
    supabase
      .from("integrations")
      .select("id, provider, status, updated_at")
      .eq("organization_id", ctx.organizationId)
      .order("provider"),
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
  };
}
