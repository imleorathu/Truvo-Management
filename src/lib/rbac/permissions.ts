export type Permission =
  // Dashboard scopes
  | "dashboard.view"
  | "dashboard.company.view"
  | "dashboard.finance.view"
  | "dashboard.projects.view"
  | "dashboard.personal.view"
  // Projects
  | "projects.view"
  | "projects.create"
  | "projects.edit"
  | "projects.delete"
  | "projects.manage"
  // Tasks & My Work
  | "tasks.view"
  | "tasks.create"
  | "tasks.edit"
  | "tasks.assign"
  | "tasks.complete"
  // Clients, Campaigns & Calendar
  | "clients.view"
  | "campaigns.view"
  | "calendar.view"
  // Creative Operations
  | "creative.view"
  | "approvals.view"
  | "files.view"
  // Team & Operations
  | "attendance.view"
  | "worklogs.view"
  | "team.view"
  | "team.workload.view"
  | "departments.view"
  | "departments.manage"
  // Business & Finance
  | "finance.view"
  | "finance.create"
  | "finance.edit"
  | "finance.delete"
  | "invoices.view"
  | "expenses.view"
  | "retainers.view"
  | "reports.view"
  // Intelligence
  | "ai.view"
  | "automations.view"
  | "knowledge.view"
  // Administration
  | "profile.view"
  | "users.view"
  | "users.invite"
  | "users.delete"
  | "users.manage"
  | "roles.view"
  | "roles.manage"
  | "settings.view"
  | "settings.manage"
  | "integrations.manage"
  | "activity.view"
  // Client Portal
  | "portal.view";

export type DashboardPresetKey =
  | "owner"
  | "finance_head"
  | "project_manager"
  | "team_member";

export type PermissionContext = {
  userId: string;
  organizationId: string;
  primaryRole: string;
  roles: string[];
  permissions: Permission[];
  dashboardPreset: DashboardPresetKey;
};

/**
 * Owner-only administration permissions that can never be escalated via ordinary role overrides.
 */
export const OWNER_PROTECTED_PERMISSIONS: ReadonlySet<Permission> = new Set([
  "roles.manage",
  "users.delete",
  "integrations.manage",
]);

const ALL_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.company.view",
  "dashboard.finance.view",
  "dashboard.projects.view",
  "dashboard.personal.view",
  "projects.view",
  "projects.create",
  "projects.edit",
  "projects.delete",
  "projects.manage",
  "tasks.view",
  "tasks.create",
  "tasks.edit",
  "tasks.assign",
  "tasks.complete",
  "clients.view",
  "campaigns.view",
  "calendar.view",
  "creative.view",
  "approvals.view",
  "files.view",
  "attendance.view",
  "worklogs.view",
  "team.view",
  "team.workload.view",
  "departments.view",
  "departments.manage",
  "finance.view",
  "finance.create",
  "finance.edit",
  "finance.delete",
  "invoices.view",
  "expenses.view",
  "retainers.view",
  "reports.view",
  "ai.view",
  "automations.view",
  "knowledge.view",
  "profile.view",
  "users.view",
  "users.invite",
  "users.delete",
  "users.manage",
  "roles.view",
  "roles.manage",
  "settings.view",
  "settings.manage",
  "integrations.manage",
  "activity.view",
  "portal.view",
];

const FINANCE_HEAD_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.finance.view",
  "finance.view",
  "finance.create",
  "finance.edit",
  "finance.delete",
  "invoices.view",
  "expenses.view",
  "retainers.view",
  "reports.view",
  "clients.view",
  "projects.view",
  "tasks.view",
  "tasks.complete",
  "calendar.view",
  "attendance.view",
  "worklogs.view",
  "team.view",
  "ai.view",
  "knowledge.view",
  "profile.view",
];

const PROJECT_MANAGER_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.projects.view",
  "projects.view",
  "projects.create",
  "projects.edit",
  "projects.manage",
  "tasks.view",
  "tasks.create",
  "tasks.edit",
  "tasks.assign",
  "tasks.complete",
  "clients.view",
  "campaigns.view",
  "calendar.view",
  "creative.view",
  "approvals.view",
  "files.view",
  "attendance.view",
  "worklogs.view",
  "team.view",
  "team.workload.view",
  "departments.view",
  "reports.view",
  "ai.view",
  "automations.view",
  "knowledge.view",
  "profile.view",
  "activity.view",
];

const TEAM_MEMBER_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.personal.view",
  "projects.view",
  "tasks.view",
  "tasks.complete",
  "calendar.view",
  "creative.view",
  "files.view",
  "attendance.view",
  "worklogs.view",
  "team.view",
  "ai.view",
  "knowledge.view",
  "profile.view",
];

const CLIENT_PERMISSIONS: Permission[] = ["portal.view", "profile.view"];

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  finance_manager: FINANCE_HEAD_PERMISSIONS,
  financial_head: FINANCE_HEAD_PERMISSIONS,
  project_manager: PROJECT_MANAGER_PERMISSIONS,
  department_manager: PROJECT_MANAGER_PERMISSIONS,
  account_manager: PROJECT_MANAGER_PERMISSIONS,
  member: TEAM_MEMBER_PERMISSIONS,
  team_member: TEAM_MEMBER_PERMISSIONS,
  freelancer: TEAM_MEMBER_PERMISSIONS,
  client: CLIENT_PERMISSIONS,
};

/**
 * Resolves the effective permission set for an authenticated user from their server-side
 * role assignments and optional authorized overrides. Default-deny for all unlisted permissions.
 */
export function resolvePermissionsForRoles(
  roles: string[],
  overrides?: { grant?: Permission[]; deny?: Permission[] }
): Permission[] {
  const normalizedRoles = roles.map((r) => r.trim().toLowerCase()).filter(Boolean);
  const isOwnerOrAdmin = normalizedRoles.some((r) => r === "owner" || r === "admin");

  const resolved = new Set<Permission>();
  for (const role of normalizedRoles) {
    const perms = ROLE_PERMISSIONS[role];
    if (perms) {
      for (const p of perms) resolved.add(p);
    }
  }

  if (overrides?.grant) {
    for (const p of overrides.grant) {
      // Never allow non-owner overrides to escalate to owner-protected administration
      if (!isOwnerOrAdmin && OWNER_PROTECTED_PERMISSIONS.has(p)) continue;
      resolved.add(p);
    }
  }

  if (overrides?.deny && !normalizedRoles.includes("owner")) {
    for (const p of overrides.deny) {
      resolved.delete(p);
    }
  }

  return Array.from(resolved);
}

/**
 * Resolves the declarative dashboard configuration preset from effective permissions.
 */
export function resolveDashboardPreset(
  permissions: readonly Permission[],
  primaryRole: string
): DashboardPresetKey {
  const permSet = new Set(permissions);
  if (
    primaryRole === "owner" ||
    primaryRole === "admin" ||
    permSet.has("dashboard.company.view")
  ) {
    return "owner";
  }
  if (permSet.has("dashboard.finance.view") || permSet.has("finance.view")) {
    return "finance_head";
  }
  if (
    permSet.has("dashboard.projects.view") ||
    permSet.has("projects.manage") ||
    permSet.has("team.workload.view")
  ) {
    return "project_manager";
  }
  return "team_member";
}

export function hasPermission(
  permissions: readonly Permission[] | undefined | null,
  permission: Permission
): boolean {
  if (!permissions || permissions.length === 0) return false;
  return permissions.includes(permission);
}

export function hasAnyPermission(
  permissions: readonly Permission[] | undefined | null,
  required: readonly Permission[]
): boolean {
  if (!permissions || permissions.length === 0) return false;
  return required.some((p) => permissions.includes(p));
}
