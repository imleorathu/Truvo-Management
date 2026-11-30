import type React from "react";
import { cn } from "@/utils/cn";

export function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      className={cn(
        "apple-press inline-flex items-center justify-center gap-2 rounded-[8px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/25 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-45",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-9 px-4 text-[14px]",
        size === "lg" && "h-11 px-5 text-[14px]",
        variant === "primary" &&
          "bg-brand text-[#080808] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-brand-hover",
        variant === "secondary" &&
          "bg-[#080808] text-[#F4F4F2] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-neutral-800 dark:bg-[#F4F4F2] dark:text-[#080808] dark:hover:bg-neutral-200",
        variant === "outline" &&
          "border border-line bg-surface text-ink hover:bg-surface-muted",
        variant === "ghost" && "text-secondary hover:bg-surface-muted hover:text-ink",
        variant === "danger" &&
          "border border-brand/30 bg-brand/8 text-brand-ink hover:bg-brand hover:text-[#080808] dark:text-brand",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
