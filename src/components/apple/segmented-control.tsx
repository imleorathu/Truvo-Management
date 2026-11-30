"use client";

import { motion } from "motion/react";
import { APPLE_SPRING_SNAPPY } from "@/lib/motion";
import { cn } from "@/components/ui";
import type React from "react";

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  icon?: React.ReactNode;
};

/**
 * Quiet segmented control with exact nested radius (10px outer - 4px padding = 6px inner)
 * and TRUVO signature vermilion registration underline on the active option.
 */
export function SegmentedControl<T extends string>({
  id,
  options,
  value,
  onChange,
  className,
}: {
  id: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-line bg-surface-muted p-1",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "apple-press relative inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-medium transition-colors",
              active ? "text-ink" : "text-secondary hover:text-ink"
            )}
          >
            {active && (
              <motion.span
                layoutId={`segment-pill-${id}`}
                transition={APPLE_SPRING_SNAPPY}
                className="absolute inset-0 rounded-[6px] border border-line bg-surface shadow-soft"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
            </span>
            {active && (
              <span
                aria-hidden
                className="absolute bottom-1 left-1/2 z-10 h-[2px] w-4 -translate-x-1/2 rounded-full bg-brand"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
