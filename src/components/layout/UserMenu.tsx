"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, LogOut } from "lucide-react";
import { signOut } from "@/lib/actions";
import { SubmitButton, UserAvatar } from "@/components/ui";
import { APPLE_SPRING_SNAPPY } from "@/utils/motion";

export function UserMenu({
  userFullName,
  userEmail,
  userAvatarUrl,
  open,
  onToggle,
}: {
  userFullName: string;
  userEmail?: string;
  userAvatarUrl?: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  const [liveAvatarUrl, setLiveAvatarUrl] = useState<string | null>(
    userAvatarUrl ?? null
  );

  useEffect(() => {
    setLiveAvatarUrl(userAvatarUrl ?? null);
  }, [userAvatarUrl]);

  useEffect(() => {
    function handleAvatarUpdated(event: Event) {
      const detail = (event as CustomEvent<{ avatarUrl?: string | null }>).detail;
      if (detail && "avatarUrl" in detail) {
        setLiveAvatarUrl(detail.avatarUrl ?? null);
      }
    }
    window.addEventListener("truvo:avatar-updated", handleAvatarUpdated);
    return () =>
      window.removeEventListener("truvo:avatar-updated", handleAvatarUpdated);
  }, []);

  return (
    <div className="relative border-l border-line pl-2">
      <button
        onClick={onToggle}
        className="apple-press flex h-9 items-center gap-2 rounded-[8px] px-2 hover:bg-surface"
        aria-label="Open user menu"
      >
        <UserAvatar
          src={liveAvatarUrl}
          name={userFullName}
          email={userEmail}
          size="sm"
        />
        <span className="hidden max-w-[120px] truncate text-[13px] font-medium text-ink sm:inline">
          {userFullName}
        </span>
        <ChevronDown size={14} strokeWidth={1.5} className="hidden text-muted sm:block" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={APPLE_SPRING_SNAPPY}
            className="studio-popover absolute right-0 top-full z-40 mt-2 w-56 rounded-[12px] p-1"
          >
            <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5">
              <UserAvatar
                src={liveAvatarUrl}
                name={userFullName}
                email={userEmail}
                size="md"
              />
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-ink">
                  {userFullName}
                </div>
                <div className="truncate text-[12px] text-muted">{userEmail}</div>
              </div>
            </div>
            <div className="py-1">
              <Link
                href="/profile"
                className="block rounded-[8px] px-3 py-2 text-[13px] text-ink hover:bg-surface-muted"
              >
                My profile
              </Link>
              <Link
                href="/settings"
                className="block rounded-[8px] px-3 py-2 text-[13px] text-ink hover:bg-surface-muted"
              >
                Workspace settings
              </Link>
              <Link
                href="/portal"
                className="block rounded-[8px] px-3 py-2 text-[13px] text-ink hover:bg-surface-muted"
              >
                Client portal preview
              </Link>
            </div>
            <form action={signOut} className="border-t border-line pt-1">
              <SubmitButton
                variant="ghost"
                pendingText="Signing out..."
                className="h-auto w-full justify-start rounded-[8px] px-3 py-2 text-[13px] font-normal text-secondary hover:bg-surface-muted hover:text-ink"
              >
                <LogOut size={15} strokeWidth={1.5} /> Sign out
              </SubmitButton>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
