import { paiseToRupees, rupeesToPaise } from '../src/utils/money.js';

describe('money utility (rupees <-> paise)', () => {
  it('converts valid decimal rupees to exact integer paise', () => {
    expect(rupeesToPaise(0)).toBe(0);
    expect(rupeesToPaise('0.00')).toBe(0);
    expect(rupeesToPaise(1847.85)).toBe(184785);
    expect(rupeesToPaise('100.5')).toBe(10050);
    expect(rupeesToPaise('42')).toBe(4200);
  });

  it('converts integer paise to decimal rupees', () => {
    expect(paiseToRupees(0)).toBe(0);
    expect(paiseToRupees(184785)).toBe(1847.85);
    expect(paiseToRupees(10050)).toBe(100.5);
  });

  it('rejects negatives, NaN, and more than 2 decimal places', () => {
    expect(() => rupeesToPaise(-1)).toThrow();
    expect(() => rupeesToPaise('-10.50')).toThrow();
    expect(() => rupeesToPaise(Number.NaN)).toThrow();
    expect(() => rupeesToPaise('NaN')).toThrow();
    expect(() => rupeesToPaise(Number.POSITIVE_INFINITY)).toThrow();
    expect(() => rupeesToPaise(12.345)).toThrow();
    expect(() => rupeesToPaise('12.345')).toThrow();
    expect(() => rupeesToPaise('')).toThrow();
    expect(() => paiseToRupees(-5)).toThrow();
    expect(() => paiseToRupees(12.5)).toThrow();
  });
});
