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
    it('handles zero previous average without NaN and enforces default 184785 paise floor', () => {
      expect(detectSpike(184785, 0)).toBe(false);
      expect(detectSpike(184786, 0)).toBe(true);
      expect(detectSpike(50000, 0)).toBe(false);
    });

    it('requires day total to exceed both 2x the previous 7-day average and 184785 paise by default', () => {
      // Previous 7 days total = 700000 paise -> daily avg = 100000 -> 2x = 200000
      expect(detectSpike(200000, 700000)).toBe(false);
      expect(detectSpike(200001, 700000)).toBe(true);

      // Previous 7 days total = 350000 paise -> daily avg = 50000 -> 2x = 100000, but <= 184785
      expect(detectSpike(150000, 350000)).toBe(false);
    });

    it('supports custom multiplier and minimum amount including 0', () => {
      // 7-day total = 700000 -> avg = 100000; day = 250000 is 2.5x -> false with 3x, true with 2x
      expect(detectSpike(250000, 700000, 3, 184785)).toBe(false);
      // 7-day total = 875000 -> avg = 125000; 1.5x = 187500 < 200000 -> true
      expect(detectSpike(200000, 875000, 1.5, 184785)).toBe(true);
      // Minimum 0 allows small spikes above multiplier * avg, while 0 spend never spikes
      expect(detectSpike(5000, 0, 2, 0)).toBe(true);
      expect(detectSpike(0, 0, 2, 0)).toBe(false);
    });
  });
});
