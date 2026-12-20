const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${inrFormatter.format(num)}`;
}

export function formatCompactINR(amount) {
  const num = Number(amount) || 0;
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(1)}L`;
  }
  if (num >= 1000) {
    return `₹${(num / 1000).toFixed(1)}k`;
  }
  return `₹${num.toFixed(0)}`;
}

export function formatPercent(value) {
  const num = Number(value) || 0;
  return `${num.toFixed(1)}%`;
}
