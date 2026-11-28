const HOUSEHOLD_ID_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;

/**
 * Resolves and normalizes an opaque, non-PII household identifier from request headers.
 */
export function resolveHouseholdId(headerValue: string | undefined): string {
  const trimmed = headerValue?.trim() ?? "";
  return HOUSEHOLD_ID_PATTERN.test(trimmed) ? trimmed : "default-household";
}

/**
 * Strips non-printable ASCII control characters (keeping tab/newline) and trims length.
 */
export function sanitizeUserText(raw: unknown, maxLength: number): string {
  if (typeof raw !== "string") return "";
  let cleaned = "";
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      cleaned += raw[i];
    }
  }
  return cleaned.trim().slice(0, maxLength);
}
