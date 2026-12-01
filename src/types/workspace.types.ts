import type { DashboardPresetKey, Permission } from "@/lib/rbac/permissions";

export type WorkspaceOrg = {
  id: string;
  name: string;
  slug: string;
  role: string;
};

export type NotificationItem = {
  id: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
};

export type WorkspaceContext = {
  user: { id: string; email?: string; fullName: string; avatarUrl?: string | null };
  organizationId: string;
  organizationName: string;
  role: string;
  roles: string[];
  permissions: Permission[];
  dashboardPreset: DashboardPresetKey;
  workspaces: WorkspaceOrg[];
  notifications: NotificationItem[];
};
