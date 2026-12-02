import {
  getWorkspaceContext,
  getWorkspaceNotifications,
} from "@/services/supabase/workspace";
import { AppLayout } from "./AppLayout";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const ctx = await getWorkspaceContext();
  const notifications = await getWorkspaceNotifications(
    ctx.user.id,
    ctx.organizationId
  );
  return (
    <AppLayout
      userEmail={ctx.user.email}
      userFullName={ctx.user.fullName}
      userId={ctx.user.id}
      userAvatarUrl={ctx.user.avatarUrl}
      role={ctx.role}
      permissions={ctx.permissions}
      organizationName={ctx.organizationName}
      workspaces={ctx.workspaces}
      notifications={notifications}
    >
      {children}
    </AppLayout>
  );
}
