/**
 * Authoritative project visibility predicate enforced on the backend for both
 * `/projects` listing and direct `/projects/[id]` URL access.
 */
export function canUserAccessProject(params: {
  role: string;
  userId: string;
  userDepartmentId: string | null;
  project: {
    id: string;
    manager_id: string | null;
    created_by?: string | null;
    department_id: string | null;
    client_id: string | null;
  };
  memberProjectIds: ReadonlySet<string>;
  taskProjectIds: ReadonlySet<string>;
  clientIds: ReadonlySet<string>;
}): boolean {
  const { role, userId, project, memberProjectIds, taskProjectIds, clientIds } =
    params;

  if (role === "owner" || role === "admin") return true;

  if (role === "client") {
    return Boolean(project.client_id && clientIds.has(project.client_id));
  }

  if (
    project.manager_id === userId ||
    project.created_by === userId ||
    memberProjectIds.has(project.id)
  ) {
    return true;
  }

  if (role === "account_manager") {
    return Boolean(project.client_id && clientIds.has(project.client_id));
  }

  if (role === "member" || role === "freelancer") {
    return taskProjectIds.has(project.id);
  }

  return false;
}
