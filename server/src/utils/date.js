const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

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

/**
 * Returns current UTC month as YYYY-MM.
 */
export function getCurrentUtcMonth(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Returns number of days in a YYYY-MM month (handles leap years accurately).
 */
export function getDaysInMonth(monthStr) {
  if (!MONTH_PATTERN.test(monthStr)) {
    throw new Error('Month must be in YYYY-MM format');
  }
  const [year, month] = monthStr.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Returns UTC start (00:00:00.000Z), end (23:59:59.999Z), and daysInMonth for YYYY-MM.
 */
export function parseMonthRange(monthStr) {
  if (!MONTH_PATTERN.test(monthStr)) {
    return null;
  }
  const [year, month] = monthStr.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month - 1, daysInMonth, 23, 59, 59, 999));
  return { year, month, daysInMonth, start, end };
}

/**
 * Returns the previous calendar month in YYYY-MM format.
 */
export function getPreviousMonth(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 2, 1));
  return getCurrentUtcMonth(date);
}

/**
 * Returns an ordered array of N YYYY-MM strings ending at endMonthStr.
 */
export function getLastNMonths(endMonthStr, count) {
  const [year, month] = endMonthStr.split('-').map(Number);
  const result = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - offset, 1));
    result.push(getCurrentUtcMonth(date));
  }
  return result;
}

/**
 * Shifts a UTC date by deltaDays and returns a new UTC midnight Date.
 */
export function shiftUtcDays(date, deltaDays) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + deltaDays)
  );
}
