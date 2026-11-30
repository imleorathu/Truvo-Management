"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorState({
  title = "Something went wrong",
  message = "An unexpected error occurred while loading this view.",
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="studio-card mx-auto my-8 flex max-w-md flex-col items-center rounded-[14px] p-8 text-center">
      <AlertTriangle size={20} strokeWidth={1.5} className="text-brand" />
      <h2 className="mt-3 text-[16px] font-medium text-ink">{title}</h2>
      <p className="mt-1.5 text-[13px] leading-5 text-secondary">{message}</p>
      {onRetry && (
        <Button size="sm" variant="outline" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
