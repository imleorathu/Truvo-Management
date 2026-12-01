"use client";

import { ErrorState } from "@/components/shared";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isNetworkError = /failed to fetch|networkerror|load failed/i.test(
    error.message || ""
  );
  const message = isNetworkError
    ? "Temporary connection issue while loading this workspace view. Click Try again to reload."
    : error.message || "An unexpected workspace error occurred.";

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-lg space-y-2">
        <ErrorState
          title="Unable to load this view"
          message={message}
          onRetry={() => {
            reset();
          }}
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
