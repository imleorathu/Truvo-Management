export interface DeleteUserRuleInput {
  actorId: string;
  actorRole: string;
  targetId: string;
  targetRole: string;
  sameOrganization: boolean;
  activeOwnerCount: number;
}

export interface DeleteUserRuleResult {
  allowed: boolean;
  statusCode: number;
  code: string;
  reason?: string;
}

/**
 * Authoritative RBAC & safety matrix for Delete User.
 * Shared between UI visibility checks and server-side API enforcement.
 */
export function evaluateDeleteUserPermission(
  input: DeleteUserRuleInput
): DeleteUserRuleResult {
  const actorRole = input.actorRole.toLowerCase();
  const targetRole = input.targetRole.toLowerCase();

  if (actorRole !== "owner" && actorRole !== "admin") {
    return {
      allowed: false,
      statusCode: 403,
      code: "FORBIDDEN_ROLE",
      reason: "Only workspace Owners and Admins can delete users.",
    };
  }

  if (input.actorId === input.targetId) {
    return {
      allowed: false,
      statusCode: 400,
      code: "SELF_DELETE_FORBIDDEN",
      reason: "You cannot delete your own account from User Management.",
    };
  }

  if (!input.sameOrganization) {
    return {
      allowed: false,
      statusCode: 404,
      code: "CROSS_ORG_FORBIDDEN",
      reason: "Target user was not found in your organization.",
    };
  }

  if (targetRole === "owner") {
    if (input.activeOwnerCount <= 1) {
      return {
        allowed: false,
        statusCode: 409,
        code: "LAST_OWNER_PROTECTED",
        reason: "Cannot delete the last active workspace Owner.",
      };
    }
    return {
      allowed: false,
      statusCode: 403,
      code: "OWNER_TRANSFER_REQUIRED",
      reason: "Owner accounts cannot be deleted without first transferring ownership.",
    };
  }

  if (actorRole === "admin" && targetRole === "admin") {
    return {
      allowed: false,
      statusCode: 403,
      code: "ADMIN_CANNOT_DELETE_ADMIN",
      reason: "Admins cannot delete other Admins. Only the workspace Owner can remove an Admin.",
    };
  }

  return {
    allowed: true,
    statusCode: 200,
    code: "ALLOWED",
  };
}
