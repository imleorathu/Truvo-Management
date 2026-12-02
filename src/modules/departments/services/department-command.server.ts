import "server-only";
import { hasPermission, type Permission } from "@/lib/rbac/permissions";
import { isDepartmentAdministrator } from "./department-policy";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/services/supabase/server";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { loadDepartments } from "./departments.server";

export function departmentError(error: unknown) {
  console.error("Department operation failed", error);
  return NextResponse.json(
    { error: "Unable to load department information. Please retry." },
    { status: 500 },
  );
}

export async function departmentCommand(
  action: string,
  id: string | null,
  payload: unknown,
) {
  const ctx = await getOptionalWorkspaceContext();
  if (!ctx)
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  const required: Permission =
    action === "delete"
      ? "departments.delete"
      : action === "update"
        ? "departments.edit"
        : action === "add_members"
          ? "departments.members.add"
          : action === "remove_member"
            ? "departments.members.remove"
            : "departments.manage";
  if (
    !hasPermission(ctx.permissions, required) ||
    ctx.roles.includes("client") ||
    (action === "delete" && !isDepartmentAdministrator(ctx.roles))
  ) {
    return NextResponse.json(
      { error: "You cannot perform this department operation." },
      { status: 403 },
    );
  }
  if (action !== "create" && !z.string().uuid().safeParse(id).success)
    return NextResponse.json(
      { error: "Invalid department ID." },
      { status: 400 },
    );
  const db = await createClient();
  const { data, error } = await db.rpc("department_command", {
    p_org: ctx.organizationId,
    p_action: action,
    p_id: id,
    p_payload: payload,
  });
  if (error) {
    const status =
      error.code === "42501"
        ? 403
        : error.code === "P0002"
          ? 404
          : error.code === "23505" || error.code === "23514"
            ? 409
            : error.code === "22023" || error.code === "22P02"
              ? 400
              : 500;
    const message =
      error.code === "23505"
        ? "A department with this name already exists."
        : status < 500
          ? error.message
          : "Unable to save department. Please retry.";
    if (status === 500) console.error("Department command failed", error);
    return NextResponse.json({ error: message }, { status });
  }
  for (const path of [
    "/departments",
    ...(id ? [`/departments/${id}`] : []),
    "/team",
    "/users",
    "/profile",
    "/workload",
    "/dashboard",
    "/attendance",
    "/work-logs",
  ])
    revalidatePath(path);
  // The transaction has committed. A subsequent read failure must not turn a successful write into a retryable failure.
  let department = null;
  if (action !== "delete") {
    try {
      department =
        (await loadDepartments(ctx, String(data))).departments[0] ?? null;
    } catch (error) {
      console.error("Department saved; refresh failed", error);
    }
  }
  return NextResponse.json(
    { success: true, id: data, department },
    { status: action === "create" ? 201 : 200 },
  );
}
