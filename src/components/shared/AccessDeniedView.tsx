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

        {/* OriginKit Biscuit Animal Avatar */}
        <div className="mb-6 flex items-center justify-center">
          <BiscuitAvatar size={136} />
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
