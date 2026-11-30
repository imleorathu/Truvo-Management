"use client";

import { ErrorState } from "@/components/shared";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <ErrorState
          title="Unable to load this view"
          message={error.message || "An unexpected workspace error occurred."}
          onRetry={reset}
        />
      </div>
    </div>
  );
}
