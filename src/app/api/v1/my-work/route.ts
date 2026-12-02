import { NextResponse } from "next/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";
import { getMyWorkTasks } from "@/modules/my-work/services/my-work.service";
import { createRequestId, logServerError } from "@/utils/reliability";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET(request: Request) {
  const requestId = createRequestId();
  const startedAt = Date.now();
  try {
    const ctx = await getOptionalWorkspaceContext();
    if (!ctx) {
      return NextResponse.json(
        { error: "Authentication required.", requestId },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }
    if (ctx.role === "client") {
      return NextResponse.json(
        { error: "Forbidden.", requestId },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
    const denied = enforceApiPermission(ctx, "tasks.view");
    if (denied) return denied;

    const tasks = await getMyWorkTasks(
      ctx,
      new URL(request.url).searchParams.get("scope") === "personal",
    );
    return NextResponse.json(
      { tasks, requestId },
      { headers: NO_STORE_HEADERS },
    );
  } catch (err: unknown) {
    logServerError({
      requestId,
      endpoint: "/api/v1/my-work",
      operation: "list_my_work",
      status: 500,
      errorCategory: "unhandled_exception",
      durationMs: Date.now() - startedAt,
      message:
        err instanceof Error ? err.message : "Failed to load assigned tasks.",
    });
    return NextResponse.json(
      { error: "Unable to load your assigned tasks right now.", requestId },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
