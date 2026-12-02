export type Permission =
  // Dashboard scopes
  | "dashboard.view"
  | "dashboard.company.view"
  | "dashboard.admin.view"
  | "dashboard.finance.view"
  | "dashboard.projects.view"
  | "dashboard.department.view"
  | "dashboard.account.view"
  | "dashboard.personal.view"
  | "dashboard.freelancer.view"
  // Projects
  | "projects.view"
  | "projects.create"
  | "projects.edit"
  | "projects.delete"
  | "projects.manage"
  | "projects.financials.view"
  | "projects.financials.create"
  | "projects.financials.edit"
  | "projects.financials.manage"
  // Clients
  | "clients.view"
  | "clients.manage"
  // Tasks & My Work
  | "tasks.view"
  | "tasks.create"
  | "tasks.edit"
  | "tasks.assign"
  | "tasks.complete"
  // Campaigns & Calendar
  | "campaigns.view"
  | "calendar.view"
  // Creative Operations & Files
  | "creative.view"
  | "approvals.view"
  | "files.view"
  // Team, Time & Leave
  | "attendance.view"
  | "worklogs.view"
  | "team.view"
  | "team.workload.view"
  | "departments.view"
  | "departments.manage"
  | "departments.edit"
  | "departments.delete"
  | "departments.members.add"
  | "departments.members.remove"
  | "departments.manager.assign"
  | "leave.view"
  | "leave.manage"
  | "leave.approve"
  // Business & Finance
  | "finance.view"
  | "finance.create"
  | "finance.edit"
  | "finance.delete"
  | "invoices.view"
  | "invoices.create"
  | "invoices.edit"
  | "payments.view"
  | "payments.manage"
  | "expenses.view"
  | "expenses.create"
  | "expenses.edit"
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
  // Client Portal (Isolated)
  | "portal.view"
  | "client_projects.view"
  | "client_approvals.manage"
  | "client_invoices.view";

export type CanonicalRole =
  | "owner"
  | "admin"
  | "project_manager"
  | "department_manager"
  | "account_manager"
  | "finance_manager"
  | "member"
  | "freelancer"
  | "client";

export type DashboardPresetKey =
  | "owner"
  | "admin"
  | "project_manager"
  | "department_manager"
  | "account_manager"
  | "finance_manager"
  | "team_member"
  | "freelancer"
  | "client";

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

const FULL_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.company.view",
  "dashboard.admin.view",
  "dashboard.finance.view",
  "dashboard.projects.view",
  "dashboard.department.view",
  "dashboard.account.view",
  "dashboard.personal.view",
  "projects.view",
  "projects.create",
  "projects.edit",
  "projects.delete",
  "projects.manage",
  "projects.financials.view",
  "projects.financials.create",
  "projects.financials.edit",
  "projects.financials.manage",
  "clients.view",
  "clients.manage",
  "tasks.view",
  "tasks.create",
  "tasks.edit",
  "tasks.assign",
  "tasks.complete",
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
  "departments.edit",
  "departments.delete",
  "departments.members.add",
  "departments.members.remove",
  "departments.manager.assign",
  "leave.view",
  "leave.manage",
  "leave.approve",
  "finance.view",
  "finance.create",
  "finance.edit",
  "finance.delete",
  "invoices.view",
  "invoices.create",
  "invoices.edit",
  "payments.view",
  "payments.manage",
  "expenses.view",
  "expenses.create",
  "expenses.edit",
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

// 3. Project Manager: Workspace Read | Delivery & Ops Full | Finance None | Admin None | Portal None
const PROJECT_MANAGER_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.projects.view",
  "projects.view",
  "projects.create",
  "projects.edit",
  "projects.manage",
  "clients.view",
  "tasks.view",
  "tasks.create",
  "tasks.edit",
  "tasks.assign",
  "tasks.complete",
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

// 4. Department Manager: Workspace Read | Delivery & Ops Full + Leave | Finance None | Admin None | Portal None
const DEPARTMENT_MANAGER_PERMISSIONS: Permission[] = [
  ...PROJECT_MANAGER_PERMISSIONS,
  "dashboard.department.view",
  "departments.manage",
  "departments.edit",
  "departments.members.add",
  "departments.members.remove",
  "leave.view",
  "leave.manage",
  "leave.approve",
];

// 5. Account Manager: Workspace Read | Delivery & Ops Clients & Projects + Assigned Tasks | Finance None | Admin None | Portal None
const ACCOUNT_MANAGER_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.account.view",
  "clients.view",
  "clients.manage",
  "projects.view",
  "projects.create",
  "projects.edit",
  "tasks.view",
  "tasks.complete",
  "campaigns.view",
  "calendar.view",
  "approvals.view",
  "files.view",
  "attendance.view",
  "worklogs.view",
  "team.view",
  "ai.view",
  "knowledge.view",
  "profile.view",
];

// 6. Finance Manager: Workspace Read | Delivery Read/Edit | Finance: Invoices, Payments, Expenses | Admin None | Portal None
const FINANCE_MANAGER_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.finance.view",
  "projects.view",
  "clients.view",
  "tasks.view",
  "tasks.complete",
  "calendar.view",
  "attendance.view",
  "worklogs.view",
  "team.view",
  "finance.view",
  "finance.create",
  "finance.edit",
  "invoices.view",
  "invoices.create",
  "invoices.edit",
  "payments.view",
  "payments.manage",
  "expenses.view",
  "expenses.create",
  "expenses.edit",
  "retainers.view",
  "reports.view",
  "ai.view",
  "knowledge.view",
  "profile.view",
];

// 7. Team Member: Workspace Read | Delivery & Ops: Tasks, Studio, Time | Finance None | Admin None | Portal None
const TEAM_MEMBER_PERMISSIONS: Permission[] = [
  "departments.view",
  "dashboard.view",
  "dashboard.personal.view",
  "projects.view",
  "tasks.view",
  "tasks.complete",
  "calendar.view",
  "creative.view",
  "attendance.view",
  "worklogs.view",
  "team.view",
  "ai.view",
  "knowledge.view",
  "profile.view",
];

// 8. Freelancer: Workspace Read | Delivery & Ops: Tasks, Time, Files | Finance None | Admin None | Portal None
const FREELANCER_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "dashboard.freelancer.view",
  "projects.view",
  "tasks.view",
  "tasks.complete",
  "calendar.view",
  "worklogs.view",
  "files.view",
  "knowledge.view",
  "profile.view",
];

// 9. Client: Workspace Isolated | Own Projects & Approvals | Own Invoices Only | Admin None | Client Portal
const CLIENT_PERMISSIONS: Permission[] = [
  "portal.view",
  "client_projects.view",
  "client_approvals.manage",
  "client_invoices.view",
  "profile.view",
];

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  owner: FULL_PERMISSIONS,
  admin: FULL_PERMISSIONS,
  project_manager: PROJECT_MANAGER_PERMISSIONS,
  department_manager: DEPARTMENT_MANAGER_PERMISSIONS,
  account_manager: ACCOUNT_MANAGER_PERMISSIONS,
  finance_manager: FINANCE_MANAGER_PERMISSIONS,
  financial_head: FINANCE_MANAGER_PERMISSIONS,
  member: TEAM_MEMBER_PERMISSIONS,
  team_member: TEAM_MEMBER_PERMISSIONS,
  freelancer: FREELANCER_PERMISSIONS,
  client: CLIENT_PERMISSIONS,
};

export const NINE_ROLE_DEFINITIONS: Array<{
  role: CanonicalRole;
  label: string;
  workspace: string;
  delivery: string;
  finance: string;
  admin: string;
  portal: string;
  preset: DashboardPresetKey;
}> = [
  { role: "owner", label: "Owner / Super Admin", workspace: "Full", delivery: "Full", finance: "Full", admin: "Full", portal: "Full Preview", preset: "owner" },
  { role: "admin", label: "Admin", workspace: "Full", delivery: "Full", finance: "Full", admin: "Full", portal: "Full Preview", preset: "admin" },
  { role: "project_manager", label: "Project Manager", workspace: "Read", delivery: "Full", finance: "None", admin: "None", portal: "None", preset: "project_manager" },
  { role: "department_manager", label: "Department Manager", workspace: "Read", delivery: "Full + Leave", finance: "None", admin: "None", portal: "None", preset: "department_manager" },
  { role: "account_manager", label: "Account Manager", workspace: "Read", delivery: "Clients & Projects", finance: "None", admin: "None", portal: "None", preset: "account_manager" },
  { role: "finance_manager", label: "Finance Manager", workspace: "Read", delivery: "Read/Edit", finance: "Invoices, Payments, Expenses", admin: "None", portal: "None", preset: "finance_manager" },
  { role: "member", label: "Team Member", workspace: "Read", delivery: "Tasks, Studio, Time", finance: "None", admin: "None", portal: "None", preset: "team_member" },
  { role: "freelancer", label: "Freelancer", workspace: "Read", delivery: "Tasks, Time, Files", finance: "None", admin: "None", portal: "None", preset: "freelancer" },
  { role: "client", label: "Client", workspace: "Isolated", delivery: "Own Projects & Approvals", finance: "Own Invoices Only", admin: "None", portal: "Client Portal", preset: "client" },
];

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
 * Resolves the exact 9-role declarative dashboard configuration preset from effective permissions.
 */
export function resolveDashboardPreset(
  permissions: readonly Permission[],
  primaryRole: string
): DashboardPresetKey {
  const normalized = primaryRole.trim().toLowerCase();
  if (normalized === "owner") return "owner";
  if (normalized === "admin") return "admin";
  if (normalized === "client") return "client";
  if (normalized === "department_manager") return "department_manager";
  if (normalized === "account_manager") return "account_manager";
  if (normalized === "project_manager") return "project_manager";
  if (normalized === "finance_manager" || normalized === "financial_head") {
    return "finance_manager";
  }
  if (normalized === "freelancer") return "freelancer";

  const permSet = new Set(permissions);
  if (permSet.has("dashboard.company.view")) return "owner";
  if (permSet.has("dashboard.finance.view") || permSet.has("finance.view")) {
    return "finance_manager";
  }
  if (permSet.has("leave.approve")) return "department_manager";
  if (permSet.has("clients.manage") && !permSet.has("team.workload.view")) {
    return "account_manager";
  }
  if (permSet.has("projects.manage") || permSet.has("team.workload.view")) {
    return "project_manager";
  }
  if (permSet.has("portal.view") && !permSet.has("dashboard.view")) {
    return "client";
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
