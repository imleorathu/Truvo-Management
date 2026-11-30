"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, CheckCheck } from "lucide-react";
import { markAllNotificationsRead } from "@/services/notifications";
import { APPLE_SPRING_SNAPPY } from "@/utils/motion";
import { cn } from "@/utils/cn";
import type { NotificationItem } from "@/types";

export function NotificationCenter({
  notifications,
  open,
  onToggle,
}: {
  notifications: NotificationItem[];
  open: boolean;
  onToggle: () => void;
}) {
  const [items, setItems] = useState(notifications);

  useEffect(() => {
    setItems(notifications);
  }, [notifications]);

  const unreadCount = items.filter((n) => !n.read_at).length;

  async function handleMarkAllRead() {
    setItems((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }))
    );
    await markAllNotificationsRead();
  }

  return (
    <div className="relative">
      <button
        onClick={onToggle}
        className="apple-press relative flex h-9 w-9 items-center justify-center rounded-[8px] border border-line bg-surface text-secondary hover:text-ink"
        aria-label="Notifications"
      >
        <Bell size={16} strokeWidth={1.5} />
        {unreadCount > 0 && (
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-brand" />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={APPLE_SPRING_SNAPPY}
            className="studio-popover absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-[12px]"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-[13px] font-medium text-ink">Notifications</span>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[12px] text-secondary hover:text-ink"
                >
                  <CheckCheck size={14} strokeWidth={1.5} /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-72 divide-y divide-line overflow-y-auto">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-[13px] text-muted">
                  No unread notifications
                </div>
              ) : (
                items.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      "px-4 py-3 text-[13px]",
                      !n.read_at && "bg-surface-muted/60"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{n.title}</span>
                      {!n.read_at && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      )}
                    </div>
                    {n.body && (
                      <p className="mt-1 text-[12px] leading-5 text-secondary">
                        {n.body}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
