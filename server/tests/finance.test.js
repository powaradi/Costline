import { getDaysInMonth } from '../src/utils/date.js';
import { burnStatus, detectSpike, forecast } from '../src/utils/finance.js';

describe('finance pure utilities', () => {
  describe('forecast', () => {
    it('projects spend accurately on the first day of the month and mid-month', () => {
      expect(forecast(500, 1, 30)).toBe(15000);
      expect(forecast(1000, 10, 30)).toBe(3000);
    });

    it('handles February in a leap year (29 days) vs non-leap year (28 days)', () => {
      const leapDays = getDaysInMonth('2024-02');
      const nonLeapDays = getDaysInMonth('2025-02');
      expect(leapDays).toBe(29);
      expect(nonLeapDays).toBe(28);
      expect(forecast(1000, 10, leapDays)).toBe(2900);
      expect(forecast(1000, 10, nonLeapDays)).toBe(2800);
    });

    it('returns 0 when spend, daysElapsed, or daysInMonth is 0', () => {
      expect(forecast(0, 10, 30)).toBe(0);
      expect(forecast(1000, 0, 30)).toBe(0);
    });
  });

  describe('burnStatus', () => {
    it('classifies ok (<80), warning (80..99.99), and over (>=100)', () => {
      expect(burnStatus(799, 1000)).toEqual({ burnPercent: 79.9, status: 'ok' });
      expect(burnStatus(800, 1000)).toEqual({ burnPercent: 80, status: 'warning' });
      expect(burnStatus(995, 1000)).toEqual({ burnPercent: 99.5, status: 'warning' });
      expect(burnStatus(1000, 1000)).toEqual({ burnPercent: 100, status: 'over' });
      expect(burnStatus(1250, 1000)).toEqual({ burnPercent: 125, status: 'over' });
      // Status stays consistent with the rounded burnPercent value
      expect(burnStatus(799.96, 1000)).toEqual({ burnPercent: 80, status: 'warning' });
      expect(burnStatus(999.99, 1000)).toEqual({ burnPercent: 100, status: 'over' });
    });

    it('handles zero budget cleanly', () => {
      expect(burnStatus(0, 0)).toEqual({ burnPercent: 0, status: 'ok' });
      expect(burnStatus(500, 0)).toEqual({ burnPercent: 100, status: 'over' });
    });
  });

  describe('detectSpike', () => {
    it('handles zero previous average without NaN and enforces ₹1,847.85 floor', () => {
      expect(detectSpike(1847.85, 0)).toBe(false);
      expect(detectSpike(1847.86, 0)).toBe(true);
      expect(detectSpike(500, 0)).toBe(false);
    });

    it('requires day total to exceed both 2x the previous 7-day average and ₹1,847.85', () => {
      // Previous 7 days total = 7000 -> daily avg = 1000 -> 2x = 2000
      expect(detectSpike(2000, 7000)).toBe(false);
      expect(detectSpike(2000.01, 7000)).toBe(true);

      // Previous 7 days total = 3500 -> daily avg = 500 -> 2x = 1000, but <= 1847.85
      expect(detectSpike(1500, 3500)).toBe(false);
    });
  });
});
