import { NextResponse } from "next/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";
import { getProjectsPageData } from "@/modules/projects/services/project.service";
import { createRequestId, logServerError } from "@/utils/reliability";

/**
 * GET /api/v1/projects
 * Authenticated, permission-filtered Projects listing endpoint with requestId diagnostics.
 */
export async function GET() {
  const requestId = createRequestId();
  const startedAt = Date.now();
  try {
    const ctx = await getOptionalWorkspaceContext();
    if (!ctx) {
      return NextResponse.json(
        { error: "Authentication required.", requestId },
        { status: 401 }
      );
    }

    const denied = enforceApiPermission(ctx, "projects.view");
    if (denied) return denied;

    const data = await getProjectsPageData(ctx);
    return NextResponse.json(
      { ...data, requestId },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (err: unknown) {
    logServerError({
      requestId,
      endpoint: "/api/v1/projects",
      operation: "list_projects",
      status: 500,
      errorCategory: "unhandled_exception",
      durationMs: Date.now() - startedAt,
      message: err instanceof Error ? err.message : "Unknown error",
    });
    return NextResponse.json(
      { error: "Unable to load projects. Please try again.", requestId },
      { status: 500 }
    );
  }
}
