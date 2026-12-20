export function getCurrentUtcMonth() {
  return new Date().toISOString().slice(0, 7);
}

export function getMonthBoundsUtc(month) {
  const [year, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(daysInMonth).padStart(2, '0')}`,
    daysInMonth,
  };
}

export function formatMonthShort(month) {
  const [year, m] = month.split('-').map(Number);
  const dt = new Date(Date.UTC(year, (m || 1) - 1, 1));
  return `${dt.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase()} ${year}`;
}

export function formatMonthLong(month) {
  const [year, m] = month.split('-').map(Number);
  const dt = new Date(Date.UTC(year, (m || 1) - 1, 1));
  return `${dt.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }).toUpperCase()} ${year}`;
}

export function getRecentUtcMonths(count = 6, baseMonth = getCurrentUtcMonth()) {
  const [year, m] = baseMonth.split('-').map(Number);
  const result = [];
  for (let i = 0; i < count; i += 1) {
    const dt = new Date(Date.UTC(year, (m || 1) - 1 - i, 1));
    const value = dt.toISOString().slice(0, 7);
    result.push({ value, label: formatMonthShort(value) });
  }
  return result;
}
