import { hasPermission } from "@/lib/rbac/permissions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { loadDepartments } from "@/modules/departments/services/departments.server";
import { departmentChange } from "@/modules/departments/services/department-schema";
import {
  departmentCommand,
  departmentError,
} from "@/modules/departments/services/department-command.server";

type Context = { params: Promise<{ departmentId: string }> };
export async function GET(_request: Request, context: Context) {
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
  const { departmentId } = await context.params;
  if (!z.string().uuid().safeParse(departmentId).success)
    return NextResponse.json(
      { error: "Invalid department ID." },
      { status: 400 },
    );
  try {
    const data = await loadDepartments(ctx, departmentId);
    if (!data.departments.length)
      return NextResponse.json(
        { error: "Department not found." },
        { status: 404 },
      );
    return NextResponse.json(
      { ...data, department: data.departments[0] },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return departmentError(error);
  }
}
export async function PATCH(request: Request, context: Context) {
  const parsed = departmentChange.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  const { departmentId } = await context.params;
  return departmentCommand(parsed.data.action, departmentId, parsed.data);
}
