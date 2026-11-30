"use client";

import { cn } from "@/components/ui";

type TruvoLogoProps = {
  variant?: "full" | "mark";
  surface?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
};

/**
 * Official TRUVO Orange continuous-loop symbol (`/brand/truvo-mark.png`).
 * Preserves original aspect ratio (2:1) on a transparent background.
 */
export function TruvoMark({ className }: { className?: string }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/brand/truvo-mark.png?v=2"
      alt="TRUVO"
      width={1024}
      height={512}
      className={cn("h-5 w-auto shrink-0 object-contain select-none", className)}
    />
  );
}

/**
 * Official TRUVO Brand Logo (`/brand/truvo-logo.png` & `/brand/truvo-mark.png`).
 * Never distorts, stretches, rotates, or alters the supplied artwork.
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
          surface === "dark" ? "bg-[#080808]" : "bg-[#080808]/5",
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
    size === "sm" ? "h-12" : size === "lg" ? "h-20" : "h-16";

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center select-none overflow-hidden",
        surface === "light" && "rounded-[8px] bg-[#080808] px-3 py-1",
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/truvo-logo.png?v=3"
        alt="TRUVO"
        width={1024}
        height={398}
        className={cn("block w-auto shrink-0 object-contain", heightClass)}
      />
    </div>
  );
}
