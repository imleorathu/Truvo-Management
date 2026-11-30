"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ROUTE_LABELS } from "@/config/navigation";
import { cn } from "@/utils/cn";

export function Breadcrumbs({ pathname }: { pathname: string }) {
  const parts = pathname.split("/").filter(Boolean);
  const crumbs = parts.map((part, idx) => {
    const href = "/" + parts.slice(0, idx + 1).join("/");
    const label =
      ROUTE_LABELS[part] ??
      (part.length > 18 ? `${part.slice(0, 8)}…` : part.replaceAll("-", " "));
    return { href, label };
  });

  return (
    <nav
      aria-label="Breadcrumb"
      className="hidden items-center gap-1.5 text-[13px] text-muted xl:flex"
    >
      <Link href="/dashboard" className="text-secondary hover:text-ink">
        TRUVO
      </Link>
      {crumbs.map((b, i) => (
        <span key={b.href} className="flex items-center gap-1.5">
          <ChevronRight size={14} strokeWidth={1.5} className="text-muted" />
          <Link
            href={b.href}
            className={cn(
              "transition-colors",
              i === crumbs.length - 1
                ? "font-medium text-ink"
                : "text-secondary hover:text-ink"
            )}
          >
            {b.label}
          </Link>
        </span>
      ))}
    </nav>
  );
}
