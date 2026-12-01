import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { WorkspaceContext } from "@/types";
import {
  hasAnyPermission,
  hasPermission,
  type Permission,
} from "./permissions";

/**
 * Server Component / Page authorization guard.
 * Default-deny: redirects unauthorized users cleanly without exposing protected data.
 */
export function requirePermission(
  ctx: WorkspaceContext,
  permission: Permission,
  fallbackPath?: string
): void {
  if (!hasPermission(ctx.permissions, permission)) {
    const target = fallbackPath ?? (ctx.role === "client" ? "/portal" : "/dashboard");
    redirect(target);
  }
}

export function requireAnyPermission(
  ctx: WorkspaceContext,
  permissions: readonly Permission[],
  fallbackPath?: string
): void {
  if (!hasAnyPermission(ctx.permissions, permissions)) {
    const target = fallbackPath ?? (ctx.role === "client" ? "/portal" : "/dashboard");
    redirect(target);
  }
}

/**
 * API Route authorization guard.
 * Returns a 403 NextResponse if the authenticated user lacks the required permission,
 * or null if authorized.
 */
export function enforceApiPermission(
  ctx: WorkspaceContext,
  permission: Permission,
  message?: string
): NextResponse | null {
  if (!hasPermission(ctx.permissions, permission)) {
    return NextResponse.json(
      {
        error:
          message ??
          `Forbidden: missing required permission "${permission}".`,
        code: "FORBIDDEN",
        requiredPermission: permission,
      },
      { status: 403 }
    );
  }
  return null;
}
