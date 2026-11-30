import crypto from "node:crypto";

export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";

export const ALLOWED_INVITE_ROLES = [
  "owner",
  "admin",
  "project_manager",
  "department_manager",
  "account_manager",
  "finance_manager",
  "manager",
  "member",
  "freelancer",
  "client",
] as const;

export type InviteRole = (typeof ALLOWED_INVITE_ROLES)[number];

/**
 * Generates a 256-bit cryptographically secure random URL-safe token.
 * Raw tokens must NEVER be persisted to the database or written to logs.
 */
export function generateInvitationToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * Computes a deterministic SHA-256 hex digest of an invitation token.
 */
export function hashInvitationToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim(), "utf8").digest("hex");
}

export function computeInvitationStatus(row: {
  status?: string | null;
  accepted_at?: string | null;
  revoked_at?: string | null;
  expires_at: string;
}): InvitationStatus {
  if (row.accepted_at || row.status === "accepted") return "accepted";
  if (row.revoked_at || row.status === "revoked") return "revoked";
  if (new Date(row.expires_at).getTime() <= Date.now()) return "expired";
  return "pending";
}

export function canAssignInviteRole(actorRole: string, targetRole: InviteRole): boolean {
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return targetRole !== "owner";
  return false;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkInvitationRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 15 * 60 * 1000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}
