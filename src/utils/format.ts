export const DEFAULT_TIMEZONE = "Asia/Colombo";

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Parse date-only strings (YYYY-MM-DD) at noon UTC so calendar day never shifts across timezones.
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T12:00:00Z`
    : trimmed;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatNumberStable(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatCurrency(amount: number, currency = "LKR"): string {
  return `${currency} ${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount))}`;
}

export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Deterministic SSR-safe HH:mm (24h) in the canonical workspace timezone.
 */
export function formatTimeInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): string {
  const d = toValidDate(value);
  if (!d) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh === "24" ? "00" : hh}:${mm}`;
}

/**
 * Deterministic SSR-safe "dd MMM yyyy" (e.g. "01 Dec 2026") in the canonical workspace timezone.
 */
export function formatDateInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): string {
  const d = toValidDate(value);
  if (!d) return typeof value === "string" && value ? value : "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).formatToParts(d);
  const dd = parts.find((p) => p.type === "day")?.value ?? "";
  const mon = parts.find((p) => p.type === "month")?.value ?? "";
  const yyyy = parts.find((p) => p.type === "year")?.value ?? "";
  return `${dd} ${mon} ${yyyy}`;
}

/**
 * Deterministic SSR-safe "dd MMM" (e.g. "01 Dec").
 */
export function formatShortDateInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): string {
  const d = toValidDate(value);
  if (!d) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    day: "2-digit",
    month: "short",
  }).formatToParts(d);
  const dd = parts.find((p) => p.type === "day")?.value ?? "";
  const mon = parts.find((p) => p.type === "month")?.value ?? "";
  return `${dd} ${mon}`;
}

/**
 * Deterministic SSR-safe "EEE, dd MMM yyyy" (e.g. "Tue, 01 Dec 2026").
 */
export function formatWeekdayDateInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): string {
  const d = toValidDate(value);
  if (!d) return typeof value === "string" && value ? value : "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).formatToParts(d);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
  const dd = parts.find((p) => p.type === "day")?.value ?? "";
  const mon = parts.find((p) => p.type === "month")?.value ?? "";
  const yyyy = parts.find((p) => p.type === "year")?.value ?? "";
  return `${wd}, ${dd} ${mon} ${yyyy}`;
}

/**
 * Deterministic SSR-safe "dd MMM yyyy, HH:mm".
 */
export function formatDateTimeInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): string {
  const d = toValidDate(value);
  if (!d) return "—";
  return `${formatDateInTz(d, timezone)}, ${formatTimeInTz(d, timezone)}`;
}

/**
 * Deterministic SSR-safe "dd MMM, HH:mm".
 */
export function formatShortDateTimeInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): string {
  const d = toValidDate(value);
  if (!d) return "—";
  return `${formatShortDateInTz(d, timezone)}, ${formatTimeInTz(d, timezone)}`;
}

/**
 * Deterministic SSR-safe "MMMM yyyy" (e.g. "December 2026").
 */
export function formatMonthYearInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): string {
  const d = toValidDate(value);
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    month: "long",
    year: "numeric",
  }).format(d);
}

/**
 * Deterministic SSR-safe hour (0-23) in the canonical workspace timezone.
 */
export function getHourInTz(
  value: string | Date | null | undefined,
  timezone = DEFAULT_TIMEZONE
): number {
  const d = toValidDate(value);
  if (!d) return 10;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 10);
  return h === 24 ? 0 : h;
}

export function formatDateSafe(
  value: string | null | undefined,
  _pattern = "dd MMM yyyy"
): string {
  if (!value) return "—";
  if (_pattern.includes("HH:mm")) {
    return formatDateTimeInTz(value);
  }
  return formatDateInTz(value);
}

/**
 * Returns YYYY-MM-DD in the specified IANA timezone (defaults to Asia/Colombo).
 */
export function getLocalWorkDate(
  timezone = DEFAULT_TIMEZONE,
  now = new Date()
): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const y = parts.find((p) => p.type === "year")?.value ?? "2026";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${d}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function getLocalHourMinute(
  timezone = DEFAULT_TIMEZONE,
  now = new Date()
): { hour: number; minute: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const hourRaw = Number(parts.find((p) => p.type === "hour")?.value ?? 9);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    return { hour: hourRaw === 24 ? 0 : hourRaw, minute };
  } catch {
    return { hour: now.getHours(), minute: now.getMinutes() };
  }
}
