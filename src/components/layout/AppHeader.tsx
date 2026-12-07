"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Bot, Menu, Moon, Plus, Sun } from "lucide-react";
import { filterQuickCreateByPermissions } from "@/config/navigation";
import { hasPermission, type Permission } from "@/lib/rbac/permissions";
import { TruvoLogo } from "@/components/brand/truvo-logo";
import { GlobalSearch } from "@/components/shared/GlobalSearch";
import { NotificationCenter } from "@/components/shared/NotificationCenter";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { Breadcrumbs } from "./Breadcrumbs";
import { UserMenu } from "./UserMenu";
import { APPLE_SPRING_SNAPPY } from "@/utils/motion";
import type { NotificationItem } from "@/types";

export function AppHeader({
  pathname,
  role,
  permissions,
  dark,
  userFullName,
  userEmail,
  userAvatarUrl,
  userId,
  notifications,
  quickCreateOpen,
  notifOpen,
  profileOpen,
  onOpenMobile,
  onToggleTheme,
  onToggleQuickCreate,
  onToggleNotif,
  onToggleProfile,
}: {
  pathname: string;
  role: string;
  permissions: Permission[];
  dark: boolean;
  userFullName: string;
  userEmail?: string;
  userAvatarUrl?: string | null;
  userId: string;
  notifications: NotificationItem[];
  quickCreateOpen: boolean;
  notifOpen: boolean;
  profileOpen: boolean;
  onOpenMobile: () => void;
  onToggleTheme: () => void;
  onToggleQuickCreate: () => void;
  onToggleNotif: () => void;
  onToggleProfile: () => void;
}) {
  const quickCreateItems = filterQuickCreateByPermissions(permissions);
  const canUseAssistant = hasPermission(permissions, "ai.view");
  return (
    <header className="studio-bar sticky top-0 z-20 flex h-16 items-center justify-between gap-4 px-4 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onOpenMobile}
          className="apple-press flex h-9 w-9 items-center justify-center rounded-[8px] border border-line bg-surface text-ink lg:hidden"
          aria-label="Open menu"
        >
          <Menu size={16} strokeWidth={1.5} />
        </button>
        <Link href="/dashboard" className="apple-press hidden sm:inline-flex lg:hidden">
          <TruvoLogo variant="full" surface={dark ? "dark" : "light"} size="sm" />
        </Link>
        <Link href="/dashboard" className="apple-press inline-flex sm:hidden">
          <TruvoLogo variant="mark" surface={dark ? "dark" : "light"} size="sm" />
        </Link>

        <Breadcrumbs pathname={pathname} />
        <GlobalSearch pathname={pathname} />
      </div>

      <div className="flex items-center gap-2">
        {role !== "client" && quickCreateItems.length > 0 && (
          <div className="relative">
            <button
              onClick={onToggleQuickCreate}
              aria-label="Quick create"
              aria-expanded={quickCreateOpen}
              className="apple-press inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-brand px-3.5 text-[13px] font-medium text-[#080808] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-brand-hover"
            >
              <Plus size={16} strokeWidth={1.5} />
              <span className="hidden sm:inline">New</span>
            </button>
            <AnimatePresence>
              {quickCreateOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={APPLE_SPRING_SNAPPY}
                  className="studio-popover absolute right-0 top-full z-40 mt-2 w-48 rounded-[12px] p-1"
                >
                  {quickCreateItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="block rounded-[8px] px-3 py-2 text-[13px] text-ink hover:bg-surface-muted"
                    >
                      {item.label}
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <InstallAppButton />

        {canUseAssistant && (
          <Link
            href="/ai-assistant"
            className="apple-press hidden h-9 items-center gap-2 rounded-[8px] border border-line bg-surface px-3 text-[13px] text-secondary hover:text-ink sm:inline-flex"
          >
            <Bot size={16} strokeWidth={1.5} />
            <span>Assistant</span>
          </Link>
        )}

        <button
          onClick={onToggleTheme}
          className="apple-press flex h-9 w-9 items-center justify-center rounded-[8px] border border-line bg-surface text-secondary hover:text-ink"
          title={dark ? "Switch to light theme" : "Switch to dark theme"}
          aria-label="Toggle theme"
        >
          {dark ? (
            <Sun size={16} strokeWidth={1.5} />
          ) : (
            <Moon size={16} strokeWidth={1.5} />
          )}
        </button>

        <NotificationCenter
          notifications={notifications}
          open={notifOpen}
          onToggle={onToggleNotif}
        />

        <UserMenu
          userFullName={userFullName}
          userEmail={userEmail}
          userId={userId}
          userAvatarUrl={userAvatarUrl}
          open={profileOpen}
          onToggle={onToggleProfile}
        />
      </div>
    </header>
  );
}
