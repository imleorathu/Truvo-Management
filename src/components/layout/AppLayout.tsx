"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/hooks";
import { cn } from "@/utils/cn";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { MobileNavigation } from "./MobileNavigation";
import { NavigationProgress } from "./NavigationProgress";
import type { NotificationItem, WorkspaceOrg } from "@/types";
import type { Permission } from "@/lib/rbac/permissions";

export function AppLayout({
  children,
  userEmail,
  userFullName,
  userAvatarUrl,
  userId,
  role,
  permissions,
  organizationName,
  workspaces,
  notifications,
}: {
  children: React.ReactNode;
  userEmail?: string;
  userFullName: string;
  userAvatarUrl?: string | null;
  userId: string;
  role: string;
  permissions: Permission[];
  organizationName: string;
  workspaces: WorkspaceOrg[];
  notifications: NotificationItem[];
}) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const refresh = () => router.refresh();
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("truvo-profile-photos") : null;
    if (channel) channel.onmessage = () => refresh();
    window.addEventListener("focus", refresh);
    return () => { channel?.close(); window.removeEventListener("focus", refresh); };
  }, [router]);
  const { dark, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("truvo-sidebar-collapsed") === "1") {
        setCollapsed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setQuickCreateOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("truvo-sidebar-collapsed", next ? "1" : "0");
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <NavigationProgress />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden border-r border-white/[0.08] lg:block",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <AppSidebar
          pathname={pathname}
          role={role}
          permissions={permissions}
          organizationName={organizationName}
          workspaces={workspaces}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
        />
      </aside>

      <MobileNavigation
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        pathname={pathname}
        role={role}
        permissions={permissions}
        organizationName={organizationName}
        workspaces={workspaces}
      />

      <div className={cn("min-h-screen", collapsed ? "lg:pl-16" : "lg:pl-64")}>
        <AppHeader
          pathname={pathname}
          role={role}
          permissions={permissions}
          dark={dark}
          userFullName={userFullName}
          userEmail={userEmail}
          userId={userId}
          userAvatarUrl={userAvatarUrl}
          notifications={notifications}
          quickCreateOpen={quickCreateOpen}
          notifOpen={notifOpen}
          profileOpen={profileOpen}
          onOpenMobile={() => setMobileOpen(true)}
          onToggleTheme={toggleTheme}
          onToggleQuickCreate={() => {
            setQuickCreateOpen((v) => !v);
            setNotifOpen(false);
            setProfileOpen(false);
          }}
          onToggleNotif={() => {
            setNotifOpen((v) => !v);
            setQuickCreateOpen(false);
            setProfileOpen(false);
          }}
          onToggleProfile={() => {
            setProfileOpen((v) => !v);
            setQuickCreateOpen(false);
            setNotifOpen(false);
          }}
        />
        <main
          className={cn(
            "mx-auto w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-7",
            pathname === "/dashboard"
              ? "max-w-none 3xl:max-w-[1840px]"
              : "max-w-[1440px]"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
