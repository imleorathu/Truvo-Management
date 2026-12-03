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

  async function safeRows<T>(
    label: string,
    fn: () => Promise<{ data: unknown[] | null; error: { message: string } | null }>,
  ): Promise<T[]> {
    try {
      const res = await fn();
      if (res.error) {
        console.error(`[settings.service] ${label} query failed:`, res.error.message);
        return [];
      }
      return (res.data ?? []) as T[];
    } catch (err) {
      console.error(
        `[settings.service] ${label} query threw:`,
        err instanceof Error ? err.message : String(err),
      );
      return [];
    }
  }

  const [rawMembers, integrations, departments, rawProjects, clients] =
    await Promise.all([
      safeRows<MemberJoin>("memberships", () =>
        readOrganizationRows(
          ctx,
          supabase
            .from("memberships")
            .select("id, user_id, role, profiles(full_name, job_title)")
            .eq("organization_id", ctx.organizationId)
            .order("created_at"),
        ),
      ),
      safeRows<SettingsIntegrationRow>("integrations", () =>
        readOrganizationRows(
          ctx,
          supabase
            .from("integrations")
            .select("id, provider, status, updated_at")
            .eq("organization_id", ctx.organizationId)
            .order("provider"),
        ),
      ),
      safeRows<{ id: string; name: string }>("departments", () =>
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
      ),
      safeRows<{ id: string; title: string }>("projects", () =>
        readOrganizationRows(
          ctx,
          supabase
            .from("projects")
            .select("id, title")
            .eq("organization_id", ctx.organizationId)
            .eq("archived", false)
            .order("title")
            .limit(100),
        ),
      ),
      safeRows<{ id: string; name: string }>("clients", () =>
        readOrganizationRows(
          ctx,
          supabase
            .from("clients")
            .select("id, name")
            .eq("organization_id", ctx.organizationId)
            .order("name")
            .limit(100),
        ),
      ),
    ]);

  const members: SettingsMemberRow[] = rawMembers.map((m) => ({
    id: m.id,
    user_id: m.user_id,
    role: m.role,
    full_name: m.profiles?.full_name ?? "Workspace member",
    job_title: m.profiles?.job_title ?? null,
  }));

  const projects = rawProjects.map((p) => ({
    id: p.id,
    name: p.title,
  }));

  return {
    organizationName: ctx.organizationName,
    role: ctx.role,
    isAdmin: ["owner", "admin"].includes(ctx.role),
    members,
    integrations,
    departments,
    projects,
    clients,
  };
}
