import type React from "react";
import { cn } from "@/utils/cn";

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("studio-card rounded-[14px]", className)}>
      {children}
    </div>
  );
}
