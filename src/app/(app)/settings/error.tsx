"use client";

import { ErrorState } from "@/components/shared";

export default function SettingsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-12">
      <ErrorState
        title="Unable to load Settings"
        message="We encountered a temporary problem loading workspace settings. Your saved configuration is safe — please try again."
        onRetry={reset}
      />
    </div>
  );
}
