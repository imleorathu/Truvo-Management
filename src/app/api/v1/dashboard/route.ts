import { NextResponse } from "next/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { getDashboardData } from "@/modules/dashboard/services/dashboard.service";
import { createRequestId, logServerError } from "@/utils/reliability";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

/**
 * GET /api/v1/dashboard
 * User-scoped, permission-filtered real-time dashboard payload for client-side refresh
 * and date-range updates without full-page reloads.
 */
export async function GET() {
  const requestId = createRequestId();
  const startedAt = Date.now();
  try {
    const ctx = await getOptionalWorkspaceContext();
    if (!ctx) {
      return NextResponse.json(
        { error: "Authentication required.", requestId },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const data = await getDashboardData(ctx);
    return NextResponse.json(
      { data, requestId },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    logServerError({
      requestId,
      endpoint: "/api/v1/dashboard",
      operation: "get_dashboard_analytics",
      status: 500,
      errorCategory: "unhandled_exception",
      durationMs: Date.now() - startedAt,
      message: err instanceof Error ? err.message : "Unable to load dashboard analytics.",
    });
    return NextResponse.json(
      { error: "Unable to load dashboard data right now.", requestId },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
