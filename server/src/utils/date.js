const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a strict YYYY-MM-DD string into a UTC midnight Date, or returns null if invalid calendar date.
 */
export function parseUtcDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_PATTERN.test(dateStr.trim())) {
    return null;
  }

  const trimmed = dateStr.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Formats a Date into YYYY-MM-DD in UTC.
 */
export function formatUtcDate(date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Returns true if the parsed UTC date is not later than tomorrow (UTC).
 */
export function isNotAfterTomorrowUtc(date) {
  const now = new Date();
  const tomorrowUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  );
  return date.getTime() <= tomorrowUtc.getTime();
}
