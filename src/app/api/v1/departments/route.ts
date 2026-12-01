import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { enforceApiPermission } from "@/lib/rbac";
import { createRequestId, logServerError } from "@/utils/reliability";

/**
 * GET /api/v1/departments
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

    const denied = enforceApiPermission(ctx, "departments.view");
    if (denied) return denied;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("departments")
      .select("id, name, description, lead_id, created_at, profiles(full_name)")
      .eq("organization_id", ctx.organizationId)
      .order("name");

    if (error) {
      logServerError({
        requestId,
        endpoint: "/api/v1/departments",
        operation: "list_departments",
        userId: ctx.user.id,
        status: 500,
        errorCategory: "database_query",
        dbErrorCode: error.code,
        durationMs: Date.now() - startedAt,
        message: error.message,
      });
      return NextResponse.json(
        { error: "Unable to load departments. Please try again.", requestId },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { departments: data ?? [], requestId },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err: unknown) {
    logServerError({
      requestId,
      endpoint: "/api/v1/departments",
      operation: "list_departments",
      status: 500,
      errorCategory: "unhandled_exception",
      durationMs: Date.now() - startedAt,
      message: err instanceof Error ? err.message : "Unknown error",
    });
    return NextResponse.json(
      { error: "Unable to load departments. Please try again.", requestId },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/departments
 * Creates a department safely with RBAC enforcement, lead validation, and 409 duplicate handling.
 */
export async function POST(request: Request) {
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

    const denied = enforceApiPermission(
      ctx,
      "departments.manage",
      "You do not have permission to create departments."
    );
    if (denied) return denied;

    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      description?: string;
      leadId?: string;
    };

    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim() || null;
    const leadId = String(body.leadId ?? "").trim() || null;

    if (!name) {
      return NextResponse.json(
        { error: "Department name is required.", requestId },
        { status: 400 }
      );
    }
    if (name.length > 120) {
      return NextResponse.json(
        { error: "Department name must be 120 characters or fewer.", requestId },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Check case-insensitive duplicate department name within the organization
    const { data: existing } = await supabase
      .from("departments")
      .select("id, name")
      .eq("organization_id", ctx.organizationId)
      .ilike("name", name)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          error: `A department named "${existing.name}" already exists in this workspace.`,
          code: "DUPLICATE_DEPARTMENT",
          requestId,
        },
        { status: 409 }
      );
    }

    // Validate lead_id belongs to the same organization (non-client)
    let leadName: string | null = null;
    if (leadId) {
      const { data: leadMember } = await supabase
        .from("memberships")
        .select("user_id, role, profiles(full_name)")
        .eq("organization_id", ctx.organizationId)
        .eq("user_id", leadId)
        .maybeSingle();

      if (!leadMember || leadMember.role === "client") {
        return NextResponse.json(
          {
            error: "Selected department lead is not an internal team member.",
            requestId,
          },
          { status: 400 }
        );
      }
      leadName =
        (
          leadMember as unknown as {
            profiles: { full_name: string | null } | null;
          }
        ).profiles?.full_name ?? "Team Member";
    }

    const { data: created, error } = await supabase
      .from("departments")
      .insert({
        organization_id: ctx.organizationId,
        name,
        description,
        lead_id: leadId,
      })
      .select("id, name, description, lead_id, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          {
            error: `A department named "${name}" already exists in this workspace.`,
            code: "DUPLICATE_DEPARTMENT",
            requestId,
          },
          { status: 409 }
        );
      }
      logServerError({
        requestId,
        endpoint: "/api/v1/departments",
        operation: "create_department",
        userId: ctx.user.id,
        status: 500,
        errorCategory: "database_insert",
        dbErrorCode: error.code,
        durationMs: Date.now() - startedAt,
        message: error.message,
      });
      return NextResponse.json(
        { error: "Unable to create department. Please try again.", requestId },
        { status: 500 }
      );
    }

    await supabase.from("activity_logs").insert({
      organization_id: ctx.organizationId,
      user_id: ctx.user.id,
      action: "department.created",
      entity_type: "departments",
      entity_id: created.id,
      summary: `Created department ${name}`,
    });

    revalidatePath("/departments");
    revalidatePath("/team");
    revalidatePath("/projects");

    return NextResponse.json(
      {
        success: true,
        requestId,
        department: {
          id: created.id,
          name: created.name,
          description: created.description,
          lead_id: created.lead_id,
          lead_name: leadName,
          member_count: 0,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    logServerError({
      requestId,
      endpoint: "/api/v1/departments",
      operation: "create_department",
      status: 500,
      errorCategory: "unhandled_exception",
      durationMs: Date.now() - startedAt,
      message: err instanceof Error ? err.message : "Unknown error",
    });
    return NextResponse.json(
      { error: "Unable to create department. Please try again.", requestId },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/v1/departments?id=<departmentId>
 */
export async function DELETE(request: Request) {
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

    const denied = enforceApiPermission(
      ctx,
      "departments.manage",
      "You do not have permission to delete departments."
    );
    if (denied) return denied;

    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim() ?? "";
    if (!id) {
      return NextResponse.json(
        { error: "Department ID is required.", requestId },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("departments")
      .delete()
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      logServerError({
        requestId,
        endpoint: "/api/v1/departments",
        operation: "delete_department",
        userId: ctx.user.id,
        status: 500,
        errorCategory: "database_delete",
        dbErrorCode: error.code,
        durationMs: Date.now() - startedAt,
        message: error.message,
      });
      return NextResponse.json(
        { error: "Unable to delete department. Please try again.", requestId },
        { status: 500 }
      );
    }

    revalidatePath("/departments");
    revalidatePath("/team");

    return NextResponse.json({ success: true, deletedId: id, requestId });
  } catch (err: unknown) {
    logServerError({
      requestId,
      endpoint: "/api/v1/departments",
      operation: "delete_department",
      status: 500,
      errorCategory: "unhandled_exception",
      durationMs: Date.now() - startedAt,
      message: err instanceof Error ? err.message : "Unknown error",
    });
    return NextResponse.json(
      { error: "Unable to delete department. Please try again.", requestId },
      { status: 500 }
    );
  }
}
