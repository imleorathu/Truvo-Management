import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { BackendEnv } from "../config/env.js";
import { executeStatement, queryRows, withTransaction } from "../config/oracle.js";
import { createAuthMiddleware, verifyCsrfToken } from "../middleware/auth.middleware.js";
import {
  generateId,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "../utils/crypto.js";
import { ConflictError, UnauthorizedError, ValidationError } from "../utils/errors.js";

const signupSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(1).max(160),
  organizationName: z.string().trim().min(2).max(160).optional(),
  inviteToken: z.string().trim().min(8).max(128).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

function setSessionCookies(
  reply: FastifyReply,
  env: BackendEnv,
  rawSessionToken: string,
  rawCsrfToken: string
) {
  const maxAgeSeconds = env.SESSION_TTL_HOURS * 3600;
  reply.setCookie(env.SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
    maxAge: maxAgeSeconds,
  });
  reply.setCookie(env.CSRF_COOKIE_NAME, rawCsrfToken, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function registerAuthRoutes(app: FastifyInstance, env: BackendEnv) {
  const requireAuth = createAuthMiddleware(env);

  app.get("/api/v1/auth/invite", async (request) => {
    const token = (request.query as { token?: string })?.token?.trim();
    if (!token || token.length < 8) {
      throw new ValidationError("Missing or invalid invite token");
    }

    const rows = await queryRows<{
      EMAIL: string;
      ROLE: string;
      ORG_NAME: string;
      STATUS: string;
    }>(
      `SELECT wi.email, wi.role, o.name AS org_name, wi.status
         FROM workspace_invites wi
         JOIN organizations o ON o.id = wi.organization_id
        WHERE wi.token = :token
          AND wi.status = 'pending'
          AND wi.expires_at > SYSTIMESTAMP
        FETCH FIRST 1 ROWS ONLY`,
      { token }
    );

    if (!rows[0]) {
      return { valid: false };
    }

    return {
      valid: true,
      email: rows[0].EMAIL,
      role: rows[0].ROLE,
      organizationName: rows[0].ORG_NAME,
    };
  });

  app.post(
    "/api/v1/auth/signup",
    { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = signupSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Invalid signup payload", parsed.error.flatten());
      }

      const email = parsed.data.email.toLowerCase();
      const existing = await queryRows<{ ID: string }>(
        "SELECT id FROM auth_users WHERE LOWER(email) = :email FETCH FIRST 1 ROWS ONLY",
        { email }
      );
      if (existing.length > 0) {
        throw new ConflictError("An account with this email already exists");
      }

      const userId = generateId();
      const passwordHash = await hashPassword(parsed.data.password);
      const sessionId = generateId();
      const rawSessionToken = generateOpaqueToken(32);
      const rawCsrfToken = generateOpaqueToken(24);
      const sessionTokenHash = sha256Hex(rawSessionToken);
      const csrfTokenHash = sha256Hex(rawCsrfToken);
      const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

      const { organizationId, role } = await withTransaction(async (conn) => {
        await conn.execute(
          `INSERT INTO auth_users (id, email, password_hash, is_active, email_verified)
           VALUES (:id, :email, :passwordHash, 1, 0)`,
          { id: userId, email, passwordHash }
        );

        await conn.execute(
          `INSERT INTO profiles (id, email, full_name)
           VALUES (:id, :email, :fullName)`,
          { id: userId, email, fullName: parsed.data.fullName }
        );

        let targetOrgId = generateId();
        let targetRole = "owner";

        if (parsed.data.inviteToken) {
          const inviteRes = await conn.execute<{
            ID: string;
            ORGANIZATION_ID: string;
            ROLE: string;
            DEPARTMENT_ID: string | null;
          }>(
            `SELECT id, organization_id, role, department_id
               FROM workspace_invites
              WHERE token = :token
                AND LOWER(email) = :email
                AND status = 'pending'
                AND expires_at > SYSTIMESTAMP
              FOR UPDATE`,
            { token: parsed.data.inviteToken, email }
          );
          const invite = inviteRes.rows?.[0];
          if (!invite) {
            throw new ValidationError("Invite token is invalid, expired, or does not match email");
          }
          targetOrgId = invite.ORGANIZATION_ID;
          targetRole = invite.ROLE;

          await conn.execute(
            `INSERT INTO memberships (id, organization_id, user_id, department_id, role, status)
             VALUES (:id, :orgId, :userId, :deptId, :role, 'active')`,
            {
              id: generateId(),
              orgId: targetOrgId,
              userId,
              deptId: invite.DEPARTMENT_ID,
              role: targetRole,
            }
          );

          await conn.execute(
            `UPDATE workspace_invites
                SET status = 'accepted', accepted_at = SYSTIMESTAMP
              WHERE id = :inviteId`,
            { inviteId: invite.ID }
          );
        } else {
          const orgName = parsed.data.organizationName || `${parsed.data.fullName}'s Workspace`;
          const slug = `${orgName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}-${userId.slice(0, 6)}`;

          await conn.execute(
            `INSERT INTO organizations (id, name, slug)
             VALUES (:id, :name, :slug)`,
            { id: targetOrgId, name: orgName, slug }
          );

          await conn.execute(
            `INSERT INTO memberships (id, organization_id, user_id, role, status)
             VALUES (:id, :orgId, :userId, 'owner', 'active')`,
            { id: generateId(), orgId: targetOrgId, userId }
          );
        }

        await conn.execute(
          `INSERT INTO user_sessions (
             id, user_id, organization_id, token_hash, csrf_token_hash, ip_address, user_agent, expires_at
           ) VALUES (
             :id, :userId, :orgId, :tokenHash, :csrfHash, :ip, :ua, :expiresAt
           )`,
          {
            id: sessionId,
            userId,
            orgId: targetOrgId,
            tokenHash: sessionTokenHash,
            csrfHash: csrfTokenHash,
            ip: request.ip,
            ua: String(request.headers["user-agent"] ?? "").slice(0, 500),
            expiresAt,
          }
        );

        return { organizationId: targetOrgId, role: targetRole };
      });

      setSessionCookies(reply, env, rawSessionToken, rawCsrfToken);
      return reply.status(201).send({
        user: { id: userId, email, fullName: parsed.data.fullName },
        organizationId,
        role,
        csrfToken: rawCsrfToken,
      });
    }
  );

  app.post(
    "/api/v1/auth/login",
    { config: { rateLimit: { max: 15, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Invalid login credentials", parsed.error.flatten());
      }

      const email = parsed.data.email.toLowerCase();
      const users = await queryRows<{
        ID: string;
        EMAIL: string;
        PASSWORD_HASH: string;
        IS_ACTIVE: number;
        MUST_RESET_PASSWORD: number;
        LOCKED_UNTIL: Date | null;
        FULL_NAME: string | null;
        ORGANIZATION_ID: string;
        ROLE: string;
      }>(
        `SELECT u.id, u.email, u.password_hash, u.is_active, u.must_reset_password, u.locked_until,
                p.full_name, m.organization_id, m.role
           FROM auth_users u
           JOIN profiles p ON p.id = u.id
           JOIN memberships m ON m.user_id = u.id AND m.status = 'active'
          WHERE LOWER(u.email) = :email
          FETCH FIRST 1 ROWS ONLY`,
        { email }
      );

      const user = users[0];
      if (!user || user.IS_ACTIVE !== 1) {
        throw new UnauthorizedError("Invalid email or password");
      }
      if (user.LOCKED_UNTIL && user.LOCKED_UNTIL.getTime() > Date.now()) {
        throw new UnauthorizedError("Account temporarily locked due to repeated failed attempts");
      }

      const valid = await verifyPassword(parsed.data.password, user.PASSWORD_HASH);
      if (!valid) {
        await executeStatement(
          `UPDATE auth_users
              SET failed_login_attempts = failed_login_attempts + 1,
                  locked_until = CASE WHEN failed_login_attempts + 1 >= 5
                                      THEN SYSTIMESTAMP + INTERVAL '15' MINUTE
                                      ELSE locked_until END,
                  updated_at = SYSTIMESTAMP
            WHERE id = :id`,
          { id: user.ID }
        );
        throw new UnauthorizedError("Invalid email or password");
      }

      const rawSessionToken = generateOpaqueToken(32);
      const rawCsrfToken = generateOpaqueToken(24);
      const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

      await withTransaction(async (conn) => {
        await conn.execute(
          `UPDATE auth_users
              SET failed_login_attempts = 0, locked_until = NULL,
                  last_login_at = SYSTIMESTAMP, updated_at = SYSTIMESTAMP
            WHERE id = :id`,
          { id: user.ID }
        );
        await conn.execute(
          `INSERT INTO user_sessions (
             id, user_id, organization_id, token_hash, csrf_token_hash, ip_address, user_agent, expires_at
           ) VALUES (
             :id, :userId, :orgId, :tokenHash, :csrfHash, :ip, :ua, :expiresAt
           )`,
          {
            id: generateId(),
            userId: user.ID,
            orgId: user.ORGANIZATION_ID,
            tokenHash: sha256Hex(rawSessionToken),
            csrfHash: sha256Hex(rawCsrfToken),
            ip: request.ip,
            ua: String(request.headers["user-agent"] ?? "").slice(0, 500),
            expiresAt,
          }
        );
      });

      setSessionCookies(reply, env, rawSessionToken, rawCsrfToken);
      return {
        user: { id: user.ID, email: user.EMAIL, fullName: user.FULL_NAME },
        organizationId: user.ORGANIZATION_ID,
        role: user.ROLE,
        mustResetPassword: user.MUST_RESET_PASSWORD === 1,
        csrfToken: rawCsrfToken,
      };
    }
  );

  app.post("/api/v1/auth/logout", { preHandler: [requireAuth] }, async (request, reply) => {
    verifyCsrfToken(request);
    await executeStatement(
      `UPDATE user_sessions SET revoked_at = SYSTIMESTAMP WHERE id = :sessionId`,
      { sessionId: request.auth!.sessionId }
    );
    reply.clearCookie(env.SESSION_COOKIE_NAME, { path: "/" });
    reply.clearCookie(env.CSRF_COOKIE_NAME, { path: "/" });
    return { ok: true };
  });

  app.get("/api/v1/auth/me", { preHandler: [requireAuth] }, async (request) => {
    return {
      user: {
        id: request.auth!.userId,
        email: request.auth!.email,
        fullName: request.auth!.fullName,
      },
      organizationId: request.auth!.organizationId,
      role: request.auth!.role,
    };
  });
}
