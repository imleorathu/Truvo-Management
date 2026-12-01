import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";

/**
 * Returns the server-resolved RBAC permission context for the authenticated user.
 * Cache-Control is strictly private, no-store so permission updates apply immediately
 * and responses are never shared between users.
 */
export async function GET() {
  try {
    const ctx = await getWorkspaceContext();
    return NextResponse.json(
      {
        userId: ctx.user.id,
        organizationId: ctx.organizationId,
        role: ctx.role,
        roles: ctx.roles,
        permissions: ctx.permissions,
        dashboardPreset: ctx.dashboardPreset,
      },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      }
    );
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
