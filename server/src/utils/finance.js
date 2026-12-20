export const SPIKE_DEFAULT_MULTIPLIER = 2;
export const SPIKE_DEFAULT_MINIMUM_AMOUNT_PAISE = 184785;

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
 * Returns true when a single day's total exceeds multiplier * previous 7-day average AND minAmount.
 * Operates in consistent units (integer paise by default).
 */
export function detectSpike(
  dayTotal,
  previous7DaysTotal,
  multiplier = SPIKE_DEFAULT_MULTIPLIER,
  minAmount = SPIKE_DEFAULT_MINIMUM_AMOUNT_PAISE
) {
  if (dayTotal <= 0 || dayTotal <= minAmount) {
    return false;
  }

  const previous7DayAverage = previous7DaysTotal > 0 ? previous7DaysTotal / 7 : 0;
  return dayTotal > multiplier * previous7DayAverage;
}
