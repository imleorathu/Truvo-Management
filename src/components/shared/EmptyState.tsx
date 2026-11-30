import type React from "react";
import { BRAND } from "@/config/brand";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="studio-card flex flex-col items-center justify-center rounded-[14px] px-6 py-16 text-center">
      <div className="mb-4 flex h-10 w-14 items-center justify-center rounded-[8px] bg-[#080808] p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BRAND.assets.markLogo}
          alt={BRAND.name}
          width={1024}
          height={512}
          className="h-4 w-auto object-contain select-none"
        />
      </div>
      <div className="text-[15px] font-medium text-ink">{title}</div>
      <p className="mt-1 max-w-sm text-[13px] leading-5 text-secondary">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
