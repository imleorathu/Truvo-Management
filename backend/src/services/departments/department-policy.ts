import type { AuthContext } from "../../middleware/auth.middleware.js";

export function isDepartmentAdmin(actor: AuthContext) {
  return actor.role === "owner" || actor.role === "admin";
}
export function canManageDepartment(actor: AuthContext, leadId: string | null) {
  return (
    isDepartmentAdmin(actor) ||
    (actor.role === "department_manager" && actor.userId === leadId)
  );
}
export function canViewAllDepartments(actor: AuthContext) {
  return (
    isDepartmentAdmin(actor) ||
    actor.role === "project_manager" ||
    actor.role === "manager"
  );
}
