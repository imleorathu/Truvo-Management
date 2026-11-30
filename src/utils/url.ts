/**
 * Validates and returns a safe http:// or https:// URL string.
 * Rejects javascript:, data:, vbscript:, file:, and malformed protocols to prevent XSS.
 */
export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Throws an explicit validation error if a non-empty user-supplied URL is not http(s).
 */
export function assertOptionalHttpUrl(
  raw: string | null | undefined,
  fieldLabel = "URL"
): string | null {
  if (!raw || !raw.trim()) return null;
  const safe = sanitizeHttpUrl(raw);
  if (!safe) {
    throw new Error(`${fieldLabel} must start with http:// or https://.`);
  }
  return safe;
}
