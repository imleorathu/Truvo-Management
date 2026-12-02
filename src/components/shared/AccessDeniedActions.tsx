"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LayoutDashboard } from "lucide-react";

export function AccessDeniedActions({
  dashboardHref,
  dashboardLabel,
}: {
  dashboardHref: string;
  dashboardLabel: string;
}) {
  const router = useRouter();

  function handleGoBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      const ref = document.referrer;
      const isSameOrigin =
        ref && ref.startsWith(window.location.origin) && !ref.includes("/access-denied");
      if (isSameOrigin) {
        router.back();
        return;
      }
    }
    router.push(dashboardHref);
  }

  return (
    <div className="mt-8 flex w-full max-w-xs flex-col items-center gap-2.5 sm:max-w-none sm:flex-row sm:justify-center">
      <Link
        href={dashboardHref}
        className="apple-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-brand px-6 text-[14px] font-medium text-[#080808] shadow-sm transition-colors hover:bg-brand-hover sm:w-auto"
      >
        <LayoutDashboard size={16} strokeWidth={1.7} />
        <span>{dashboardLabel}</span>
      </Link>

      <button
        type="button"
        onClick={handleGoBack}
        className="apple-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-surface px-6 text-[14px] font-medium text-ink transition-colors hover:bg-surface-muted sm:w-auto"
      >
        <ArrowLeft size={16} strokeWidth={1.7} />
        <span>Go Back</span>
      </button>
    </div>
  );
}
