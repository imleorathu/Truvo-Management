"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { APPLE_SPRING_SNAPPY } from "@/utils/motion";
import { cn } from "@/utils/cn";
import type { WorkspaceOrg } from "@/types";

export function WorkspaceSwitcher({
  organizationName,
  role,
  workspaces,
}: {
  organizationName: string;
  role: string;
  workspaces: WorkspaceOrg[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative border-b border-white/[0.08] px-3 py-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="apple-press flex h-10 w-full items-center justify-between rounded-[8px] px-3 text-left hover:bg-white/[0.05]"
      >
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium text-[#F4F4F2]">
            {organizationName}
          </div>
          <div className="text-[12px] capitalize leading-4 text-neutral-500">
            {role.replaceAll("_", " ")}
          </div>
        </div>
        <ChevronDown
          size={14}
          strokeWidth={1.5}
          className={cn(
            "shrink-0 text-neutral-500 transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={APPLE_SPRING_SNAPPY}
            className="absolute left-3 right-3 top-full z-40 mt-1 rounded-[10px] border border-white/[0.1] bg-[#141414] p-1 shadow-elevated"
          >
            {workspaces.map((ws) => (
              <div
                key={ws.id}
                className="flex h-8 items-center justify-between rounded-[6px] px-2.5 text-[13px] text-[#F4F4F2] hover:bg-white/[0.06]"
              >
                <span className="truncate">{ws.name}</span>
                <span className="ml-2 font-mono text-[11px] capitalize text-neutral-400">
                  {ws.role}
                </span>
              </div>
            ))}
            {role !== "client" && (
              <Link
                href="/portal"
                className="mt-1 flex h-8 items-center justify-between border-t border-white/[0.08] px-2.5 text-[12px] text-neutral-400 hover:text-[#F4F4F2]"
              >
                <span>Client portal preview</span>
                <ExternalLink size={14} strokeWidth={1.5} />
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
