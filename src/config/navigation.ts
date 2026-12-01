import { hasPermission, type Permission } from "@/lib/rbac/permissions";

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  permission: Permission;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export type QuickCreateItem = {
  label: string;
  href: string;
  permission: Permission;
};

export const navGroups: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard", permission: "dashboard.view" },
      { href: "/my-work", label: "My work", icon: "Inbox", permission: "tasks.view" },
      { href: "/projects", label: "Projects", icon: "FolderKanban", permission: "projects.view" },
      { href: "/tasks", label: "Tasks", icon: "ListChecks", permission: "tasks.view" },
      { href: "/clients", label: "Clients", icon: "Users", permission: "clients.view" },
      { href: "/campaigns", label: "Campaigns", icon: "Megaphone", permission: "campaigns.view" },
      { href: "/calendar", label: "Calendar", icon: "CalendarDays", permission: "calendar.view" },
    ],
  },
  {
    label: "Creative operations",
    items: [
      { href: "/creative-studio", label: "Creative studio", icon: "Palette", permission: "creative.view" },
      { href: "/content-calendar", label: "Content calendar", icon: "CalendarRange", permission: "creative.view" },
      { href: "/approvals", label: "Approvals", icon: "ClipboardCheck", permission: "approvals.view" },
      { href: "/brand-assets", label: "Brand assets", icon: "Layers", permission: "creative.view" },
      { href: "/files", label: "Files", icon: "FolderOpen", permission: "files.view" },
    ],
  },
  {
    label: "Team",
    items: [
      { href: "/attendance", label: "Attendance", icon: "Clock", permission: "attendance.view" },
      { href: "/work-logs", label: "Work logs", icon: "Timer", permission: "worklogs.view" },
      { href: "/team", label: "Members", icon: "UsersRound", permission: "team.view" },
      { href: "/departments", label: "Departments", icon: "Building2", permission: "departments.view" },
      { href: "/workload", label: "Workload", icon: "Gauge", permission: "team.workload.view" },
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/finance", label: "Finance", icon: "Wallet", permission: "finance.view" },
      { href: "/invoices", label: "Invoices", icon: "FileText", permission: "invoices.view" },
      { href: "/expenses", label: "Expenses", icon: "Receipt", permission: "expenses.view" },
      { href: "/retainers", label: "Retainers", icon: "Repeat", permission: "retainers.view" },
      { href: "/reports", label: "Reports", icon: "ChartNoAxesCombined", permission: "reports.view" },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/ai-assistant", label: "Assistant", icon: "Bot", permission: "ai.view" },
      { href: "/automations", label: "Automations", icon: "Workflow", permission: "automations.view" },
      { href: "/knowledge-base", label: "Knowledge base", icon: "BookOpen", permission: "knowledge.view" },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/profile", label: "Profile", icon: "UserCircle", permission: "profile.view" },
      { href: "/users", label: "Users", icon: "UserCog", permission: "users.manage" },
      { href: "/roles", label: "Roles and permissions", icon: "ShieldCheck", permission: "roles.manage" },
      { href: "/settings", label: "Settings", icon: "Settings2", permission: "settings.manage" },
      { href: "/integrations", label: "Integrations", icon: "Plug", permission: "integrations.manage" },
      { href: "/activity-logs", label: "Activity logs", icon: "History", permission: "activity.view" },
    ],
  },
];

export const CLIENT_NAV_GROUPS: NavGroup[] = [
  {
    label: "Client portal",
    items: [
      { href: "/portal", label: "Overview", icon: "LayoutDashboard", permission: "portal.view" },
      { href: "/profile", label: "Profile", icon: "UserCircle", permission: "profile.view" },
    ],
  },
];

/**
 * Filters navigation groups by the server-resolved permission list and removes
 * any section with zero authorized items (never leaves empty headers).
 */
export function filterNavigationByPermissions(
  role: string,
  permissions: readonly Permission[]
): NavGroup[] {
  const source = role === "client" ? CLIENT_NAV_GROUPS : navGroups;
  return source
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasPermission(permissions, item.permission)),
    }))
    .filter((group) => group.items.length > 0);
}

export const ROUTE_LABELS: Record<string, string> = {
  ...Object.fromEntries(
    navGroups
      .flatMap((g) => g.items)
      .map((item) => [item.href.replace(/^\//, ""), item.label])
  ),
  portal: "Client portal",
  "time-tracking": "Work logs",
};

export const QUICK_CREATE_ITEMS: QuickCreateItem[] = [
  { label: "Clock in / attendance", href: "/attendance", permission: "attendance.view" },
  { label: "New project", href: "/projects?new=1", permission: "projects.create" },
  { label: "New task", href: "/tasks?new=1", permission: "tasks.create" },
  { label: "Log work time", href: "/work-logs", permission: "worklogs.view" },
  { label: "New client", href: "/clients?new=1", permission: "clients.view" },
  { label: "New campaign", href: "/campaigns?new=1", permission: "campaigns.view" },
  { label: "New invoice", href: "/invoices?new=1", permission: "invoices.view" },
];

export function filterQuickCreateByPermissions(
  permissions: readonly Permission[]
): QuickCreateItem[] {
  return QUICK_CREATE_ITEMS.filter((item) =>
    hasPermission(permissions, item.permission)
  );
}
