"use client";

import { Download } from "lucide-react";
import { usePwaInstall } from "./PwaProvider";

export function InstallAppButton() {
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  if (!canInstall || isInstalled) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      aria-label="Install TRUVO App"
      title="Install TRUVO as a standalone desktop app"
      className="apple-press hidden h-9 items-center gap-1.5 rounded-[8px] border border-brand/35 bg-brand/10 px-3 text-[12px] font-medium text-brand-ink hover:bg-brand/15 dark:text-brand md:inline-flex"
    >
      <Download size={14} strokeWidth={1.7} />
      <span>Install App</span>
    </button>
  );
}
