"use client";

import { useEffect, useState } from "react";
import { cn } from "@/utils/cn";

export type UserAvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-[12px]",
  lg: "h-12 w-12 text-[15px]",
  xl: "h-16 w-16 text-[20px]",
};

export function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || "TU").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function UserAvatar({
  src,
  name,
  email,
  size = "sm",
  className,
}: {
  src?: string | null;
  name?: string | null;
  email?: string | null;
  size?: UserAvatarSize;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initials = getInitials(name, email);
  const label = name?.trim() || email?.trim() || "User";
  const showImage = Boolean(src && !failed);

  if (showImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src!}
        alt={`${label} profile photo`}
        onError={() => setFailed(true)}
        className={cn(
          "shrink-0 rounded-full border border-line object-cover bg-surface-muted",
          SIZE_CLASSES[size],
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={`${label} avatar`}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-[#080808] font-mono font-medium text-[#F4F4F2] dark:bg-[#F4F4F2] dark:text-[#080808]",
        SIZE_CLASSES[size],
        className
      )}
    >
      {initials}
    </div>
  );
}
