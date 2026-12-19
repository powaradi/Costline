export const SPIKE_MULTIPLIER = 2;
export const SPIKE_MIN_AMOUNT_RUPEES = 1847.85;
export const SPIKE_MIN_AMOUNT_PAISE = 184785;

/**
 * Projects end-of-month spend from month-to-date spend.
 */
export function forecast(monthToDate, daysElapsed, daysInMonth) {
  if (monthToDate <= 0 || daysElapsed <= 0 || daysInMonth <= 0) {
    return 0;
  }

  return Number(((monthToDate / daysElapsed) * daysInMonth).toFixed(2));
}

/**
 * Computes burn percentage and status ('ok' < 80, 'warning' 80..99.99, 'over' >= 100).
 */
export function burnStatus(spent, budget) {
  if (budget <= 0) {
    return spent > 0 ? { burnPercent: 100, status: 'over' } : { burnPercent: 0, status: 'ok' };
  }

  const rawPercent = (spent / budget) * 100;
  const burnPercent = Number(rawPercent.toFixed(2));

  let status = 'ok';
  if (burnPercent >= 100) {
    status = 'over';
  } else if (burnPercent >= 80) {
    status = 'warning';
  }

  return { burnPercent, status };
}

/**
 * Returns true when a single day's total exceeds 2x the previous 7-day daily average AND threshold.
 * Works identically in rupees (default threshold 1847.85) or paise (pass 184785).
 */
export function detectSpike(dayTotal, previous7DaysTotal, minAmount = SPIKE_MIN_AMOUNT_RUPEES) {
  if (dayTotal <= 0 || dayTotal <= minAmount) {
    return false;
  }

  const previous7DayAverage = previous7DaysTotal > 0 ? previous7DaysTotal / 7 : 0;
  return dayTotal > SPIKE_MULTIPLIER * previous7DayAverage;
}
