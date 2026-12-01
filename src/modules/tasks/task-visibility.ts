const TASK_LEADER_ROLES = new Set([
  "owner",
  "admin",
  "project_manager",
  "department_manager",
  "account_manager",
  "manager",
]);

export function isTaskLeaderRole(role: string): boolean {
  return TASK_LEADER_ROLES.has(role.toLowerCase());
}

export function canUserAccessTask(params: {
  userId: string;
  userRole: string;
  userOrganizationId: string;
  taskOrganizationId: string;
  taskAssigneeId?: string | null;
  taskReviewerId?: string | null;
  assignedUserIds?: string[];
  clientVisible?: boolean;
}): boolean {
  if (params.userOrganizationId !== params.taskOrganizationId) {
    return false;
  }

  const role = params.userRole.toLowerCase();
  if (isTaskLeaderRole(role)) {
    return true;
  }

  if (role === "client") {
    return Boolean(params.clientVisible);
  }

  if (params.taskAssigneeId === params.userId || params.taskReviewerId === params.userId) {
    return true;
  }

  if (params.assignedUserIds?.includes(params.userId)) {
    return true;
  }

  return false;
}
