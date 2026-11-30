"use client";

import { SlideOverSheet } from "@/components/apple/slide-over-sheet";
import { AppSidebar } from "./AppSidebar";
import type { WorkspaceOrg } from "@/types";

export function MobileNavigation({
  open,
  onClose,
  pathname,
  role,
  organizationName,
  workspaces,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
  role: string;
  organizationName: string;
  workspaces: WorkspaceOrg[];
}) {
  return (
    <div className="lg:hidden">
      <SlideOverSheet
        open={open}
        onClose={onClose}
        side="left"
        widthClass="max-w-[272px]"
      >
        <AppSidebar
          pathname={pathname}
          role={role}
          organizationName={organizationName}
          workspaces={workspaces}
          collapsed={false}
          isMobile
          onCloseMobile={onClose}
        />
      </SlideOverSheet>
    </div>
  );
}
