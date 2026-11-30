import Link from "next/link";
import { TruvoLogo } from "@/components/brand/truvo-logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center text-ink">
      <div className="mb-8 rounded-[12px] bg-[#080808] px-5 py-3">
        <TruvoLogo variant="full" surface="dark" size="sm" />
      </div>
      <div className="font-mono text-[13px] text-brand">404</div>
      <h1 className="type-title mt-2 text-[28px] font-medium text-ink">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-[14px] text-secondary">
        The workspace page you requested does not exist or has been moved.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-[8px] bg-brand px-5 text-[14px] font-medium text-[#080808] hover:bg-brand-hover"
      >
        Return to dashboard
      </Link>
    </main>
  );
}
