"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Bot,
  Building2,
  CalendarDays,
  CalendarRange,
  ChartNoAxesCombined,
  Circle,
  ClipboardCheck,
  Clock,
  FileText,
  FolderKanban,
  FolderOpen,
  Gauge,
  History,
  Inbox,
  Layers,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Receipt,
  Repeat,
  Settings2,
  ShieldCheck,
  Timer,
  UserCircle,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import { filterNavigationByPermissions } from "@/config/navigation";
import { TruvoLogo } from "@/components/brand/truvo-logo";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { cn } from "@/utils/cn";
import type { WorkspaceOrg } from "@/types";
import type { Permission } from "@/lib/rbac/permissions";

const SIDEBAR_ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  Inbox,
  FolderKanban,
  ListChecks,
  Users,
  Megaphone,
  CalendarDays,
  Palette,
  CalendarRange,
  ClipboardCheck,
  Layers,
  FolderOpen,
  Clock,
  Timer,
  UsersRound,
  Building2,
  Gauge,
  Wallet,
  FileText,
  Receipt,
  Repeat,
  ChartNoAxesCombined,
  Bot,
  Workflow,
  BookOpen,
  UserCircle,
  UserCog,
  ShieldCheck,
  Settings2,
  Plug,
  History,
};

/**
 * Prefetch the core daily-workflow routes automatically so sidebar navigation feels
 * instant without triggering a 31-request prefetch storm. Secondary links prefetch on hover/focus.
 */
const PRIORITY_PREFETCH_ROUTES = new Set([
  "/dashboard",
  "/my-work",
  "/projects",
  "/tasks",
  "/clients",
  "/departments",
  "/team",
  "/attendance",
  "/work-logs",
  "/finance",
  "/invoices",
  "/reports",
]);

export function AppSidebar({
  pathname,
  role,
  permissions,
  organizationName,
  workspaces,
  collapsed,
  isMobile,
  onToggleCollapse,
  onCloseMobile,
}: {
  pathname: string;
  role: string;
  permissions: Permission[];
  organizationName: string;
  workspaces: WorkspaceOrg[];
  collapsed: boolean;
  isMobile?: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const groups = useMemo(
    () => filterNavigationByPermissions(role, permissions),
    [role, permissions]
  );

  return (
    <div className="flex h-full flex-col bg-[#080808] text-[#F4F4F2]">
      {/* Prominent 80px sidebar header with official full TRUVO logo */}
      <div className="flex h-20 items-center justify-between gap-2 border-b border-white/[0.08] px-4">
        <Link
          href={role === "client" ? "/portal" : "/dashboard"}
          prefetch={true}
          className="apple-press flex flex-1 items-center overflow-visible"
        >
          <TruvoLogo
            variant={!isMobile && collapsed ? "mark" : "full"}
            surface="dark"
            size="md"
          />
        </Link>
        {isMobile ? (
          <button
            onClick={onCloseMobile}
            className="apple-press flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-400 hover:bg-white/[0.06] hover:text-[#F4F4F2]"
            aria-label="Close navigation"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        ) : (
          <button
            onClick={onToggleCollapse}
            className="apple-press flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-400 hover:bg-white/[0.06] hover:text-[#F4F4F2]"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={16} strokeWidth={1.5} />
            ) : (
              <PanelLeftClose size={16} strokeWidth={1.5} />
            )}
          </button>
        )}
      </div>

      {(!collapsed || isMobile) && (
        <WorkspaceSwitcher
          organizationName={organizationName}
          role={role}
          workspaces={workspaces}
        />
      )}

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-6 pt-2">
        {groups.map((group, gi) => (
          <div key={group.label} className={gi === 0 ? "mt-2" : "mt-6"}>
            {(!collapsed || isMobile) && (
              <div className="mb-2 px-3 text-[12px] font-normal text-neutral-500">
                {group.label}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = SIDEBAR_ICONS[item.icon] ?? Circle;
                const isCurrent =
                  pathname === item.href || pathname.startsWith(item.href + "/");
                const active = pendingHref ? pendingHref === item.href : isCurrent;
                const shouldPrefetch = PRIORITY_PREFETCH_ROUTES.has(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={shouldPrefetch}
                    onMouseEnter={() => {
                      if (!shouldPrefetch) router.prefetch(item.href);
                    }}
                    onFocus={() => {
                      if (!shouldPrefetch) router.prefetch(item.href);
                    }}
                    onClick={() => {
                      if (!isCurrent) setPendingHref(item.href);
                    }}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={cn(
                      "apple-press relative flex h-9 items-center gap-2.5 rounded-[8px] px-3 text-[14px] transition-colors",
                      collapsed && !isMobile && "justify-center px-0",
                      active
                        ? "bg-[#1A1A1A] font-medium text-[#F4F4F2] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "font-normal text-neutral-400 hover:bg-white/[0.04] hover:text-[#F4F4F2]"
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden
                        className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r bg-brand"
                      />
                    )}
                    <span className="flex w-4 shrink-0 items-center justify-center">
                      <Icon
                        size={16}
                        strokeWidth={1.5}
                        className={active ? "text-[#F4F4F2]" : "text-neutral-500"}
                      />
                    </span>
                    {(!collapsed || isMobile) && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {pendingHref === item.href && !isCurrent && (
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 shrink-0 animate-spin rounded-full border-[1.5px] border-neutral-500 border-t-brand"
                          />
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );
}
