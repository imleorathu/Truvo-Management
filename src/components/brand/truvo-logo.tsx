"use client";

import { cn } from "@/components/ui";

type TruvoLogoProps = {
  variant?: "full" | "mark";
  surface?: "light" | "dark" | "auto";
  size?: "sm" | "md" | "lg";
  className?: string;
};

/**
 * Official TRUVO Orange icon symbol (`/brand/truvo-icon-orange.svg`).
 * Preserves original 2:1 aspect ratio on a transparent background.
 */
export function TruvoMark({ className }: { className?: string }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/brand/truvo-icon-orange.svg"
      alt="TRUVO"
      width={64}
      height={32}
      className={cn("h-5 w-auto shrink-0 object-contain select-none", className)}
    />
  );
}

/**
 * Official TRUVO Brand Logo using the uploaded vector assets:
 * - Dark surfaces: `/brand/truvo-logo-white.svg`
 * - Light surfaces: `/brand/truvo-logo-black.svg`
 * - Icon mark: `/brand/truvo-icon-orange.svg`
 * Never stretches, distorts, or adds artificial boxes behind the artwork.
 */
export function TruvoLogo({
  variant = "full",
  surface = "dark",
  size = "md",
  className,
}: TruvoLogoProps) {
  if (variant === "mark") {
    return (
      <div
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-xl p-1.5",
          surface === "dark" ? "bg-[#080808]" : "bg-transparent",
          className
        )}
      >
        <TruvoMark
          className={
            size === "sm" ? "h-5" : size === "lg" ? "h-8" : "h-6"
          }
        />
      </div>
    );
  }

  const heightClass =
    size === "sm" ? "h-6" : size === "lg" ? "h-10" : "h-7";

  if (surface === "auto") {
    return (
      <div className={cn("inline-flex shrink-0 items-center select-none", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/truvo-logo-black.svg"
          alt="TRUVO"
          width={216}
          height={40}
          className={cn("block w-auto shrink-0 object-contain dark:hidden", heightClass)}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/truvo-logo-white.svg"
          alt="TRUVO"
          width={216}
          height={40}
          className={cn("hidden w-auto shrink-0 object-contain dark:block", heightClass)}
        />
      </div>
    );
  }

  const src =
    surface === "light"
      ? "/brand/truvo-logo-black.svg"
      : "/brand/truvo-logo-white.svg";

  return (
    <div className={cn("inline-flex shrink-0 items-center select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="TRUVO"
        width={216}
        height={40}
        className={cn("block w-auto shrink-0 object-contain", heightClass)}
      />
    </div>
  );
}
