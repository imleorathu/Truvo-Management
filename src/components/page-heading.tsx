import type React from "react";

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="type-title text-[28px] font-medium text-ink sm:text-[32px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-[14px] leading-5 text-secondary">
            {description.replace(/\.$/, "")}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {action}
        </div>
      ) : null}
    </div>
  );
}
