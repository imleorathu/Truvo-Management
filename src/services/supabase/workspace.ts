import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./server";
import { createAdminClient } from "./admin";
import {
  resolveDashboardPreset,
  resolvePermissionsForRoles,
} from "@/lib/rbac/permissions";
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

type NotificationRow = NotificationItem & {
  organization_id: string;
};

/**
 * Memoized per-request via React cache().
 * Uses local JWT claim verification (getClaims) before falling back to getUser(),
 * and fetches memberships + profile in a single parallel round-trip.
 * Notifications are fetched lazily by AppShell via getWorkspaceNotifications()
 * so individual pages, Server Actions, and API routes avoid a wasted DB query.
 */
export const getWorkspaceContext = cache(async (): Promise<WorkspaceContext> => {
  const supabase = await createClient();

  let userId: string | undefined;
  let userEmail: string | undefined;

  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims as { sub?: string; email?: string } | undefined;
  if (claims?.sub) {
    userId = claims.sub;
    userEmail = claims.email;
  } else {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id;
    userEmail = user?.email;
  }

  if (!userId) redirect("/login");

  const [membershipsRes, profileRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("organization_id, role, organizations(id, name, slug)")
      .eq("user_id", userId),
    supabase
      .from("profiles")
      .select("full_name, avatar_url, deleted_at")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (
    membershipsRes.error?.code === "PGRST205" ||
    membershipsRes.error?.code === "42P01"
  ) {
    redirect("/login?setup=schema");
  }

  const profileData = profileRes.data as {
    full_name?: string | null;
    avatar_url?: string | null;
    deleted_at?: string | null;
  } | null;
  if (profileData?.deleted_at) {
    redirect("/login?setup=workspace");
  }

  const rows = (membershipsRes.data ?? []) as unknown as MembershipRow[];
  const personalPrefix8 = `truvo-${userId.slice(0, 8)}`;
  const isBootstrapPersonalSlug = (row: MembershipRow) => {
    const slug = (row.organizations?.slug ?? "").toLowerCase();
    return slug.startsWith("truvo-workspace-") || slug === personalPrefix8;
  };

  // When a user belongs to multiple organizations (e.g. an older personal signup org
  // plus a shared invited workspace), ALWAYS prefer the shared multi-member organization
  // over a single-user bootstrap org.
  const memberCounts = new Map<string, number>();
  if (rows.length > 1) {
    const orgIds = Array.from(new Set(rows.map((r) => r.organization_id)));
    const countClient = createAdminClient() ?? supabase;
    const { data: orgMems } = await countClient
      .from("memberships")
      .select("organization_id")
      .in("organization_id", orgIds);
    for (const m of orgMems ?? []) {
      const oid = String(m.organization_id);
      memberCounts.set(oid, (memberCounts.get(oid) ?? 0) + 1);
    }
  }

  const sortedRows = [...rows].sort((a, b) => {
    const aShared = (memberCounts.get(a.organization_id) ?? 1) > 1 ? 0 : 1;
    const bShared = (memberCounts.get(b.organization_id) ?? 1) > 1 ? 0 : 1;
    if (aShared !== bShared) return aShared - bShared;

    const aPersonal = isBootstrapPersonalSlug(a) ? 1 : 0;
    const bPersonal = isBootstrapPersonalSlug(b) ? 1 : 0;
    if (aPersonal !== bPersonal) return aPersonal - bPersonal;

    return (
      (memberCounts.get(b.organization_id) ?? 1) -
      (memberCounts.get(a.organization_id) ?? 1)
    );
  });
  const primary = sortedRows[0];
  if (!primary?.organization_id) redirect("/login?setup=workspace");

  const workspaces: WorkspaceOrg[] = sortedRows
    .filter((r) => Boolean(r.organizations))
    .map((r) => ({
      id: r.organization_id,
      name: r.organizations?.name ?? "TRUVO Workspace",
      slug: r.organizations?.slug ?? "",
      role: r.role ?? "member",
    }));

  const primaryRole = primary.role ?? "member";
  const orgRoles = Array.from(
    new Set(
      rows
        .filter((r) => r.organization_id === primary.organization_id)
        .map((r) => r.role ?? "member")
    )
  );
  const permissions = resolvePermissionsForRoles(orgRoles);
  const dashboardPreset = resolveDashboardPreset(permissions, primaryRole);

  return {
    user: {
      id: userId,
      email: userEmail,
      fullName:
        profileData?.full_name ??
        userEmail?.split("@")[0] ??
        "TRUVO User",
      avatarUrl: profileData?.avatar_url ?? null,
    },
    organizationId: primary.organization_id,
    organizationName: primary.organizations?.name ?? "TRUVO Workspace",
    role: primaryRole,
    roles: orgRoles,
    permissions,
    dashboardPreset,
    workspaces,
    notifications: [],
  };
});

/**
 * Fetches recent notifications strictly for AppShell so page routes,
 * Server Actions, and API endpoints never pay for an unused notifications query.
 */
export const getWorkspaceNotifications = cache(
  async (userId: string, organizationId: string): Promise<NotificationItem[]> => {
    const supabase = await createClient();
    const { data } = await supabase
      .from("notifications")
      .select("id, organization_id, title, body, read_at, created_at")
      .eq("user_id", userId)
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(12);

    return ((data ?? []) as unknown as NotificationRow[]).map(
      ({ id, title, body, read_at, created_at }) => ({
        id,
        title,
        body,
        read_at,
        created_at,
      })
    );
  }
);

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
