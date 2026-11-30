import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./server";
import type {
  NotificationItem,
  WorkspaceContext,
  WorkspaceOrg,
} from "@/types";

type MembershipRow = {
  organization_id: string;
  role: string;
  organizations: { id: string; name: string; slug: string } | null;
};

/**
 * Memoized per-request via React cache() so layout + page server components share a single
 * Supabase auth + membership + profile + notifications lookup instead of executing twice.
 */
export const getWorkspaceContext = cache(async (): Promise<WorkspaceContext> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [membershipsRes, profileRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("organization_id, role, organizations(id, name, slug)")
      .eq("user_id", user.id),
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (
    membershipsRes.error?.code === "PGRST205" ||
    membershipsRes.error?.code === "42P01"
  ) {
    redirect("/login?setup=schema");
  }

  const rows = (membershipsRes.data ?? []) as unknown as MembershipRow[];
  const primary = rows[0];
  if (!primary?.organization_id) redirect("/login?setup=workspace");

  const workspaces: WorkspaceOrg[] = rows
    .filter((r) => Boolean(r.organizations))
    .map((r) => ({
      id: r.organization_id,
      name: r.organizations?.name ?? "TRUVO Workspace",
      slug: r.organizations?.slug ?? "",
      role: r.role ?? "member",
    }));

  const notifRes = await supabase
    .from("notifications")
    .select("id, title, body, read_at, created_at")
    .eq("organization_id", primary.organization_id)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(12);

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName:
        (profileRes.data as { full_name?: string | null } | null)?.full_name ??
        user.email?.split("@")[0] ??
        "TRUVO User",
    },
    organizationId: primary.organization_id,
    organizationName: primary.organizations?.name ?? "TRUVO Workspace",
    role: primary.role ?? "member",
    workspaces,
    notifications: (notifRes.data ?? []) as NotificationItem[],
  };
});

export function requireInternalAccess(ctx: WorkspaceContext) {
  if (ctx.role === "client") {
    redirect("/portal");
  }
}

export async function getOptionalWorkspaceContext() {
  try {
    return await getWorkspaceContext();
  } catch {
    return null;
  }
}
