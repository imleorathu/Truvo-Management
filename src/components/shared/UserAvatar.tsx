"use client";

import { useEffect, useState } from "react";
import { cn } from "@/utils/cn";

export type UserAvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_PIXELS = { xs: 24, sm: 28, md: 36, lg: 48, xl: 64 };

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-[12px]",
  lg: "h-12 w-12 text-[15px]",
  xl: "h-16 w-16 text-[20px]",
};

export function getInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.trim() || "TU";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function UserAvatar({
  src,
  userId,
  name,
  email,
  size = "sm",
  className,
}: {
  src?: string | null;
  userId?: string;
  name?: string | null;
  email?: string | null;
  size?: UserAvatarSize;
  className?: string;
}) {
  const [override, setOverride] = useState<{ userId: string; src: string | null } | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const imageSrc = override && override.userId === userId ? override.src : src;

  useEffect(() => {
    setOverride(null);
  }, [src, userId]);

  useEffect(() => {
    function update(event: Event) {
      const detail = (event as CustomEvent<{ userId?: string; avatarUrl?: string | null }>).detail;
      if (userId && detail?.userId === userId && "avatarUrl" in detail) {
        setOverride({ userId, src: detail.avatarUrl ?? null });
      }
    }
    window.addEventListener("truvo:avatar-updated", update);
    return () => window.removeEventListener("truvo:avatar-updated", update);
  }, [userId]);

  const initials = getInitials(name, email);
  const label = name?.trim() || email?.trim() || "User";
  const showImage = Boolean(imageSrc && imageSrc !== failedSrc);

  if (showImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={imageSrc}
        src={imageSrc!}
        width={SIZE_PIXELS[size]}
        height={SIZE_PIXELS[size]}
        aria-busy={loadedSrc !== imageSrc}
        onLoad={() => setLoadedSrc(imageSrc ?? null)}
        alt={`${label} profile photo`}
        onError={() => setFailedSrc(imageSrc ?? null)}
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
