"use client";

import { ErrorState } from "@/components/shared";

export default function ProjectsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isTransient = /failed to fetch|networkerror|load failed/i.test(
    error.message || ""
  );

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="w-full max-w-lg space-y-2">
        <ErrorState
          title="Unable to load Projects"
          message={
            isTransient
              ? "Temporary connection interruption while loading your projects. Click Try again to refresh."
              : error.message || "An error occurred while loading projects."
          }
          onRetry={reset}
        />
        {error.digest && (
          <p className="text-center font-mono text-[11px] text-muted">
            Reference ID: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}
