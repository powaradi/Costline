const RUPEE_PATTERN = /^\d+(\.\d{1,2})?$/;

/**
 * Converts decimal rupees (number or numeric string, max 2 decimal places) to integer paise.
 */
export function rupeesToPaise(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error('Amount must be a non-negative finite number');
    }
  } else if (typeof value !== 'string') {
    throw new Error('Amount must be a valid non-negative number');
  }

  const normalized = String(value).trim();
  if (!RUPEE_PATTERN.test(normalized)) {
    throw new Error('Amount must be a non-negative number with at most 2 decimal places');
  }

  const [wholePart, fracPart = ''] = normalized.split('.');
  const paise = Number(wholePart) * 100 + Number(fracPart.padEnd(2, '0'));

  if (!Number.isSafeInteger(paise)) {
    throw new Error('Amount exceeds maximum supported value');
  }

  return paise;
}

/**
 * Converts integer paise to decimal rupees rounded to 2 decimal places.
 */
export function paiseToRupees(paise) {
  if (typeof paise !== 'number' || !Number.isInteger(paise) || paise < 0) {
    throw new Error('Paise must be a non-negative integer');
  }

  return Number((paise / 100).toFixed(2));
}
