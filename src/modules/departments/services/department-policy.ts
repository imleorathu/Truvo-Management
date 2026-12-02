// A department assignment never changes an application role or project access.
export function isDepartmentAdministrator(roles: readonly string[]) {
  return roles.some((role) => role === "owner" || role === "admin");
}

export function canManageDepartment(
  roles: readonly string[],
  userId: string,
  leadId: string | null,
) {
  return (
    isDepartmentAdministrator(roles) ||
    (roles.includes("department_manager") && leadId === userId)
  );
}
