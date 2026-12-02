import { hasPermission } from "@/lib/rbac/permissions";
import { NextResponse } from "next/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { loadDepartments } from "@/modules/departments/services/departments.server";
import { departmentInput } from "@/modules/departments/services/department-schema";
import {
  departmentCommand,
  departmentError,
} from "@/modules/departments/services/department-command.server";

export async function GET() {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx)
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  if (
    !hasPermission(ctx.permissions, "departments.view") ||
    ctx.roles.includes("client")
  )
    return NextResponse.json(
      { error: "Department access denied." },
      { status: 403 },
    );
  try {
    return NextResponse.json(await loadDepartments(ctx), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return departmentError(error);
  }
}

export async function POST(request: Request) {
  const parsed = departmentInput.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  return departmentCommand("create", null, parsed.data);
}

export async function DELETE(request: Request) {
  return departmentCommand(
    "delete",
    new URL(request.url).searchParams.get("id"),
    {},
  );
}
