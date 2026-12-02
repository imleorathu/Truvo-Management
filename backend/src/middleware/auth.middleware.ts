import type { FastifyRequest } from "fastify";
import { queryRows } from "../config/oracle.js";
import type { BackendEnv } from "../config/env.js";
import { sha256Hex, timingSafeEqualHex } from "../utils/crypto.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";

export type TruvoRole = "owner" | "admin" | "manager" | "member" | "client" | "project_manager" | "department_manager" | "account_manager" | "finance_manager" | "team_member" | "freelancer";

export interface AuthContext {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string | null;
  organizationId: string;
  role: TruvoRole;
  csrfTokenHash: string;
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

const ROLE_WEIGHT: Record<TruvoRole, number> = {
  client: 1,
  project_manager: 3,
  department_manager: 2,
  account_manager: 2,
  finance_manager: 2,
  team_member: 2,
  freelancer: 2,
  member: 2,
  manager: 3,
  admin: 4,
  owner: 5,
};

export function hasMinimumRole(actual: TruvoRole, required: TruvoRole): boolean {
  return ROLE_WEIGHT[actual] >= ROLE_WEIGHT[required];
}

export function createAuthMiddleware(env: BackendEnv) {
  return async function requireAuth(request: FastifyRequest) {
    const rawToken = request.cookies?.[env.SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== "string") {
      throw new UnauthorizedError("Missing session cookie");
    }

    const tokenHash = sha256Hex(rawToken);
    const rows = await queryRows<{
      SESSION_ID: string;
      USER_ID: string;
      EMAIL: string;
      FULL_NAME: string | null;
      ORGANIZATION_ID: string;
      ROLE: TruvoRole;
      CSRF_TOKEN_HASH: string;
    }>(
      `SELECT s.id AS session_id,
              u.id AS user_id,
              u.email AS email,
              p.full_name AS full_name,
              m.organization_id AS organization_id,
              m.role AS role,
              s.csrf_token_hash AS csrf_token_hash
         FROM user_sessions s
         JOIN auth_users u ON u.id = s.user_id
         JOIN profiles p ON p.id = u.id
         JOIN memberships m
           ON m.user_id = u.id
          AND m.status = 'active'
          AND (s.organization_id IS NULL OR m.organization_id = s.organization_id)
        WHERE s.token_hash = :tokenHash
          AND s.revoked_at IS NULL
          AND s.expires_at > SYSTIMESTAMP
          AND u.is_active = 1
          AND p.deleted_at IS NULL
        FETCH FIRST 1 ROWS ONLY`,
      { tokenHash }
    );

    const session = rows[0];
    if (!session) {
      throw new UnauthorizedError("Session expired or invalid");
    }

    request.auth = {
      sessionId: session.SESSION_ID,
      userId: session.USER_ID,
      email: session.EMAIL,
      fullName: session.FULL_NAME,
      organizationId: session.ORGANIZATION_ID,
      role: session.ROLE,
      csrfTokenHash: session.CSRF_TOKEN_HASH,
    };
  };
}

export function requireRole(minimumRole: TruvoRole) {
  return async function enforceRole(request: FastifyRequest) {
    if (!request.auth) {
      throw new UnauthorizedError();
    }
    if (!hasMinimumRole(request.auth.role, minimumRole)) {
      throw new ForbiddenError(`Role '${minimumRole}' or higher is required`);
    }
  };
}

export async function requireInternalUser(request: FastifyRequest) {
  if (!request.auth) {
    throw new UnauthorizedError();
  }
  if (request.auth.role === "client") {
    throw new ForbiddenError("Internal agency membership is required");
  }
}

export function canViewFinanceRole(role: TruvoRole): boolean {
  return role === "owner" || role === "admin" || role === "finance_manager";
}

export function isProjectLeaderRole(role: TruvoRole): boolean {
  return (
    role === "owner" ||
    role === "admin" ||
    role === "manager" ||
    role === "project_manager" ||
    role === "department_manager"
  );
}

export function verifyCsrfToken(request: FastifyRequest): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }
  if (!request.auth) {
    return;
  }

  const headerToken = request.headers["x-csrf-token"];
  if (!headerToken || typeof headerToken !== "string") {
    throw new ForbiddenError("Missing CSRF token header");
  }

  const headerHash = sha256Hex(headerToken);
  if (!timingSafeEqualHex(headerHash, request.auth.csrfTokenHash)) {
    throw new ForbiddenError("Invalid CSRF token");
  }
}
