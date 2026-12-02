import type { AuthContext } from "../middleware/auth.middleware.js";

/** Read breadth only; callers must retain organization_id on every query. */
export function hasOrganizationWideOwnerAccess(
  actor: Pick<AuthContext, "role">,
) {
  return actor.role === "owner";
}
