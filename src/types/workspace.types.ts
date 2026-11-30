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
  user: { id: string; email?: string; fullName: string };
  organizationId: string;
  organizationName: string;
  role: string;
  workspaces: WorkspaceOrg[];
  notifications: NotificationItem[];
};
