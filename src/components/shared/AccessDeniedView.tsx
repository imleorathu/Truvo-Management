import { TruvoLogo } from "@/components/brand/truvo-logo";
import { BiscuitAvatar } from "./BiscuitAvatar";
import { AccessDeniedActions } from "./AccessDeniedActions";

export function AccessDeniedView({
  code = "404",
  dashboardHref = "/dashboard",
  dashboardLabel = "Back to Dashboard",
  description = "Looks like you don't have permission to access this destination.",
  compact = false,
}: {
  code?: "404" | "403";
  dashboardHref?: string;
  dashboardLabel?: string;
  description?: string;
  compact?: boolean;
}) {
  return (
    <main
      className={
        compact
          ? "relative flex min-h-[72vh] w-full flex-col items-center justify-center overflow-hidden px-4 py-12 text-center"
          : "relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-canvas px-4 py-14 text-center text-ink"
      }
    >
      {/* Subtle TRUVO studio ambient accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/[0.06] blur-3xl"
      />

      <div className="flex w-full max-w-lg flex-col items-center rounded-[20px] border border-line bg-surface/95 px-6 py-10 shadow-elevated backdrop-blur-sm sm:px-10 sm:py-12">
        {/* New TRUVO Logo */}
        <div className="mb-7">
          <TruvoLogo variant="full" surface="auto" size="md" />
        </div>

        {/* OriginKit Biscuit Animal Avatar Composition */}
        <div className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-[20px] border border-brand/25 bg-brand/[0.06] shadow-sm transition-transform duration-300 hover:scale-[1.03]">
          <div className="overflow-hidden rounded-[12px] shadow-sm">
            <BiscuitAvatar />
          </div>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 -right-1.5 rounded-full border border-surface bg-brand px-2 py-0.5 font-mono text-[10px] font-semibold text-[#080808]"
          >
            {code}
          </span>
        </div>

        {/* Prominent 404 / Status Code */}
        <div className="font-mono text-[56px] font-semibold leading-none tracking-[-0.04em] text-ink sm:text-[64px]">
          {code}
        </div>

        {/* Exact Required Message */}
        <h1 className="type-title mt-4 max-w-md text-[22px] font-medium leading-snug text-ink sm:text-[26px]">
          Access denied! Even your confidence can&apos;t unlock this page.
        </h1>

        {/* Supporting Description */}
        <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-secondary">
          {description}
        </p>

        {/* Functional Navigation Controls */}
        <AccessDeniedActions
          dashboardHref={dashboardHref}
          dashboardLabel={dashboardLabel}
        />
      </div>
    </main>
  );
}
