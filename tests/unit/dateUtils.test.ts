import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isSameDay,
  isToday,
  formatDateDisplay,
  navigateDate
} from '../../utils/date';

describe('Date Utilities', () => {
  describe('isSameDay', () => {
    it('should return true for same day timestamps', () => {
      const date1 = new Date('2026-01-09T10:00:00');
      const date2 = new Date('2026-01-09T18:30:00');

      expect(isSameDay(date1.getTime(), date2.getTime())).toBe(true);
    });

    it('should return false for different days', () => {
      const date1 = new Date('2026-01-09T23:59:59');
      const date2 = new Date('2026-01-10T00:00:00');

      expect(isSameDay(date1.getTime(), date2.getTime())).toBe(false);
    });

    it('should work with Date objects', () => {
      const date1 = new Date('2026-01-09T10:00:00');
      const date2 = new Date('2026-01-09T18:30:00');

      expect(isSameDay(date1, date2)).toBe(true);
    });

    it('should work with mixed types', () => {
      const date1 = new Date('2026-01-09T10:00:00');
      const timestamp = new Date('2026-01-09T18:30:00').getTime();

      expect(isSameDay(date1, timestamp)).toBe(true);
    });

    it('should handle midnight edge cases', () => {
      const justBeforeMidnight = new Date('2026-01-09T23:59:59.999');
      const midnight = new Date('2026-01-10T00:00:00.000');

      expect(isSameDay(justBeforeMidnight, midnight)).toBe(false);
    });

    it('should handle start of day', () => {
      const startOfDay = new Date('2026-01-09T00:00:00.000');
      const duringDay = new Date('2026-01-09T12:00:00.000');

      expect(isSameDay(startOfDay, duringDay)).toBe(true);
    });
  });

  describe('isToday', () => {
    beforeEach(() => {
      // Mock current date to 2026-01-09
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-09T12:00:00'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should return true for today timestamps', () => {
      const today = new Date('2026-01-09T15:30:00');
      expect(isToday(today.getTime())).toBe(true);
    });

    it('should return false for yesterday', () => {
      const yesterday = new Date('2026-01-08T15:30:00');
      expect(isToday(yesterday.getTime())).toBe(false);
    });

    it('should return false for tomorrow', () => {
      const tomorrow = new Date('2026-01-10T15:30:00');
      expect(isToday(tomorrow.getTime())).toBe(false);
    });

    it('should work with Date objects', () => {
      const today = new Date('2026-01-09T08:00:00');
      expect(isToday(today)).toBe(true);
    });
  });

  describe('formatDateDisplay', () => {
    it('should format date correctly', () => {
      const date = new Date('2026-01-09T12:00:00');
      const result = formatDateDisplay(date);

      // Should include weekday, month, and day (year is not included)
      expect(result).toContain('Jan');
      expect(result).toContain('9');
    });

    it('should include day of week', () => {
      const date = new Date('2026-01-09T12:00:00'); // Friday
      const result = formatDateDisplay(date);

      expect(result).toContain('Fri');
    });

    it('should handle different months', () => {
      const marchDate = new Date('2026-03-15T12:00:00');
      expect(formatDateDisplay(marchDate)).toContain('Mar');

      const decDate = new Date('2026-12-25T12:00:00');
      expect(formatDateDisplay(decDate)).toContain('Dec');
    });
  });

  describe('navigateDate', () => {
    it('should navigate to next day', () => {
      const current = new Date('2026-01-09T12:00:00');
      const next = navigateDate(current, 'next');

      expect(next.getDate()).toBe(10);
      expect(next.getMonth()).toBe(0); // January
    });

    it('should navigate to previous day', () => {
      const current = new Date('2026-01-09T12:00:00');
      const prev = navigateDate(current, 'prev');

      expect(prev.getDate()).toBe(8);
      expect(prev.getMonth()).toBe(0); // January
    });

    it('should handle month boundary (next)', () => {
      const endOfJan = new Date('2026-01-31T12:00:00');
      const firstFeb = navigateDate(endOfJan, 'next');

      expect(firstFeb.getDate()).toBe(1);
      expect(firstFeb.getMonth()).toBe(1); // February
    });

    it('should handle month boundary (prev)', () => {
      const firstFeb = new Date('2026-02-01T12:00:00');
      const lastJan = navigateDate(firstFeb, 'prev');

      expect(lastJan.getDate()).toBe(31);
      expect(lastJan.getMonth()).toBe(0); // January
    });

    it('should handle year boundary (next)', () => {
      const endOfYear = new Date('2025-12-31T12:00:00');
      const newYear = navigateDate(endOfYear, 'next');

      expect(newYear.getDate()).toBe(1);
      expect(newYear.getMonth()).toBe(0);
      expect(newYear.getFullYear()).toBe(2026);
    });

    it('should handle year boundary (prev)', () => {
      const newYear = new Date('2026-01-01T12:00:00');
      const endOfYear = navigateDate(newYear, 'prev');

      expect(endOfYear.getDate()).toBe(31);
      expect(endOfYear.getMonth()).toBe(11);
      expect(endOfYear.getFullYear()).toBe(2025);
    });

    it('should preserve time of day', () => {
      const current = new Date('2026-01-09T15:30:45.000');
      const next = navigateDate(current, 'next');

      expect(next.getHours()).toBe(15);
      expect(next.getMinutes()).toBe(30);
      expect(next.getSeconds()).toBe(45);
    });

    it('should not mutate original date', () => {
      const original = new Date('2026-01-09T12:00:00');
      const originalTime = original.getTime();

      navigateDate(original, 'next');

      expect(original.getTime()).toBe(originalTime);
    });
  });
});
