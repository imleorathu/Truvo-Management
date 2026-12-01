import { getWorkspaceContext } from "@/services/supabase/workspace";
import { AppLayout } from "./AppLayout";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const ctx = await getWorkspaceContext();
  return (
    <AppLayout
      userEmail={ctx.user.email}
      userFullName={ctx.user.fullName}
      userAvatarUrl={ctx.user.avatarUrl}
      role={ctx.role}
      permissions={ctx.permissions}
      organizationName={ctx.organizationName}
      workspaces={ctx.workspaces}
      notifications={ctx.notifications}
    >
      {children}
    </AppLayout>
  );
}
