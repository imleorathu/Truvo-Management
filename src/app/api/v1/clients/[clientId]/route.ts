import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";
import { hasPermission } from "@/lib/rbac/permissions";
import { createRequestId, logServerError, withReadRetry } from "@/utils/reliability";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

const VALID_TABS = new Set([
  "contacts",
  "projects",
  "services",
  "documents",
  "communication",
  "invoices",
  "activity",
]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const requestId = createRequestId();
  const startedAt = Date.now();
  const { clientId } = await context.params;
  const tab = request.nextUrl.searchParams.get("tab") ?? "projects";

  if (!VALID_TABS.has(tab)) {
    return NextResponse.json(
      { error: "Unsupported client tab requested.", requestId },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const ctx = await getOptionalWorkspaceContext();
    if (!ctx) {
      return NextResponse.json(
        { error: "Authentication required.", requestId },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const denied = enforceApiPermission(ctx, "clients.view");
    if (denied) return denied;

    const canViewFinance =
      hasPermission(ctx.permissions, "invoices.view") ||
      hasPermission(ctx.permissions, "finance.view");
    const canViewProjectFinancials = hasPermission(
      ctx.permissions,
      "projects.financials.view"
    );

    if (tab === "invoices" && !canViewFinance) {
      return NextResponse.json(
        { error: "You do not have permission to view client invoices.", requestId },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = await createClient();

    // Verify tenant ownership of the client before returning any child records
    const clientCheck = await withReadRetry(
      async () =>
        supabase
          .from("clients")
          .select("id")
          .eq("id", clientId)
          .eq("organization_id", ctx.organizationId)
          .maybeSingle(),
      { maxAttempts: 2 }
    );

    if (clientCheck.error) {
      throw new Error(clientCheck.error.message);
    }
    if (!clientCheck.data) {
      return NextResponse.json(
        { error: "Client not found.", requestId },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const res = await withReadRetry(async () => {
      switch (tab) {
        case "contacts":
          return supabase
            .from("client_contacts")
            .select("id, name, role, email, phone, is_primary, created_at")
            .eq("client_id", clientId)
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(100);
        case "projects":
          return supabase
            .from("projects")
            .select(
              canViewProjectFinancials
                ? "id, title, status, priority, due_date, budget"
                : "id, title, status, priority, due_date"
            )
            .eq("client_id", clientId)
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(100);
        case "services":
          return supabase
            .from("client_services")
            .select(
              canViewFinance
                ? "id, name, billing_type, monthly_fee, currency, status, deliverables_summary, start_date, renewal_date, created_at"
                : "id, name, billing_type, currency, status, deliverables_summary, start_date, renewal_date, created_at"
            )
            .eq("client_id", clientId)
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(100);
        case "documents":
          return supabase
            .from("project_files")
            .select("id, file_name, folder, file_size, created_at")
            .eq("client_id", clientId)
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(100);
        case "communication":
          return supabase
            .from("client_communications")
            .select("id, channel, subject, summary, occurred_at")
            .eq("client_id", clientId)
            .eq("organization_id", ctx.organizationId)
            .order("occurred_at", { ascending: false })
            .limit(100);
        case "invoices":
          return supabase
            .from("invoices")
            .select("id, invoice_number, amount, currency, status, due_date, created_at")
            .eq("client_id", clientId)
            .eq("organization_id", ctx.organizationId)
            .order("created_at", { ascending: false })
            .limit(100);
        case "activity":
        default:
          return supabase
            .from("activity_logs")
            .select("id, action, summary, created_at")
            .eq("organization_id", ctx.organizationId)
            .eq("entity_id", clientId)
            .order("created_at", { ascending: false })
            .limit(30);
      }
    }, { maxAttempts: 2 });

    if (res.error) {
      throw new Error(res.error.message);
    }

    return NextResponse.json(
      {
        tab,
        items: res.data ?? [],
        requestId,
        durationMs: Date.now() - startedAt,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    logServerError({
      requestId,
      endpoint: `/api/v1/clients/${clientId}`,
      operation: `client.tab.${tab}`,
      status: 500,
      errorCategory: "database",
      durationMs: Date.now() - startedAt,
      message: err instanceof Error ? err.message : "Unknown database error",
    });
    return NextResponse.json(
      {
        error: "Unable to load client tab data right now. Please try again.",
        requestId,
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
