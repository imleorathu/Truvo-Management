export type NavItem = {
  href: string;
  label: string;
  icon: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const navGroups: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
      { href: "/my-work", label: "My work", icon: "Inbox" },
      { href: "/projects", label: "Projects", icon: "FolderKanban" },
      { href: "/tasks", label: "Tasks", icon: "ListChecks" },
      { href: "/clients", label: "Clients", icon: "Users" },
      { href: "/campaigns", label: "Campaigns", icon: "Megaphone" },
      { href: "/calendar", label: "Calendar", icon: "CalendarDays" },
    ],
  },
  {
    label: "Creative operations",
    items: [
      { href: "/creative-studio", label: "Creative studio", icon: "Palette" },
      { href: "/content-calendar", label: "Content calendar", icon: "CalendarRange" },
      { href: "/approvals", label: "Approvals", icon: "ClipboardCheck" },
      { href: "/brand-assets", label: "Brand assets", icon: "Layers" },
      { href: "/files", label: "Files", icon: "FolderOpen" },
    ],
  },
  {
    label: "Team",
    items: [
      { href: "/attendance", label: "Attendance", icon: "Clock" },
      { href: "/work-logs", label: "Work logs", icon: "Timer" },
      { href: "/team", label: "Members", icon: "UsersRound" },
      { href: "/departments", label: "Departments", icon: "Building2" },
      { href: "/workload", label: "Workload", icon: "Gauge" },
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/finance", label: "Finance", icon: "Wallet" },
      { href: "/invoices", label: "Invoices", icon: "FileText" },
      { href: "/expenses", label: "Expenses", icon: "Receipt" },
      { href: "/retainers", label: "Retainers", icon: "Repeat" },
      { href: "/reports", label: "Reports", icon: "ChartNoAxesCombined" },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/ai-assistant", label: "Assistant", icon: "Bot" },
      { href: "/automations", label: "Automations", icon: "Workflow" },
      { href: "/knowledge-base", label: "Knowledge base", icon: "BookOpen" },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/profile", label: "Profile", icon: "UserCircle" },
      { href: "/users", label: "Users", icon: "UserCog" },
      { href: "/roles", label: "Roles and permissions", icon: "ShieldCheck" },
      { href: "/settings", label: "Settings", icon: "Settings2" },
      { href: "/integrations", label: "Integrations", icon: "Plug" },
      { href: "/activity-logs", label: "Activity logs", icon: "History" },
    ],
  },
];

export const ROUTE_LABELS: Record<string, string> = {
  ...Object.fromEntries(
    navGroups
      .flatMap((g) => g.items)
      .map((item) => [item.href.replace(/^\//, ""), item.label])
  ),
  portal: "Client portal",
  "time-tracking": "Work logs",
};

export const QUICK_CREATE_ITEMS = [
  { label: "Clock in / attendance", href: "/attendance" },
  { label: "New project", href: "/projects?new=1" },
  { label: "New task", href: "/tasks?new=1" },
  { label: "Log work time", href: "/work-logs" },
  { label: "New client", href: "/clients?new=1" },
  { label: "New campaign", href: "/campaigns?new=1" },
  { label: "New invoice", href: "/invoices?new=1" },
];
