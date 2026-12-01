export function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID().slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 14);
}

export type ServerDiagnosticLog = {
  requestId: string;
  endpoint: string;
  operation: string;
  userId?: string | null;
  status: number;
  errorCategory: string;
  dbErrorCode?: string | null;
  durationMs: number;
  message: string;
};

/**
 * Structured server-side diagnostic logger. Never logs credentials, tokens, or secrets.
 */
export function logServerError(entry: ServerDiagnosticLog): void {
  console.error(
    JSON.stringify({
      level: "error",
      timestamp: new Date().toISOString(),
      ...entry,
    })
  );
}

/**
 * Retries a safe, idempotent read operation up to `maxAttempts` with exponential backoff
 * on transient network/timeout errors. NEVER use for non-idempotent mutations.
 */
export async function withReadRetry<T>(
  operation: () => Promise<T>,
  options: { maxAttempts?: number; baseDelayMs?: number } = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 150;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        const delay = baseDelayMs * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

/**
 * Translates raw network/browser errors into clear user-facing messages.
 */
export function formatClientError(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    const msg = err.message || "";
    if (/failed to fetch|networkerror|load failed/i.test(msg)) {
      return "Temporary connection issue while reaching TRUVO servers. Please try again.";
    }
    return msg || fallback;
  }
  return fallback;
}
