import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isSameDay,
  isToday,
  isYesterday,
  formatDateDisplay,
  formatDateISO,
  navigateDate,
  startOfDay,
  endOfDay,
  startOfWeek,
  startOfMonth,
  addDays,
  addWeeks,
  addMonths,
  getDayName,
  daysInMonth,
  isLeapYear,
  getRelativeDateLabel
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

  describe('isYesterday', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-09T12:00:00'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should return true for yesterday', () => {
      const yesterday = new Date('2026-01-08T15:30:00');
      expect(isYesterday(yesterday)).toBe(true);
    });

    it('should return true for yesterday timestamp', () => {
      const yesterday = new Date('2026-01-08T23:59:59').getTime();
      expect(isYesterday(yesterday)).toBe(true);
    });

    it('should return false for today', () => {
      const today = new Date('2026-01-09T10:00:00');
      expect(isYesterday(today)).toBe(false);
    });

    it('should return false for two days ago', () => {
      const twoDaysAgo = new Date('2026-01-07T12:00:00');
      expect(isYesterday(twoDaysAgo)).toBe(false);
    });

    it('should return false for tomorrow', () => {
      const tomorrow = new Date('2026-01-10T12:00:00');
      expect(isYesterday(tomorrow)).toBe(false);
    });
  });

  describe('formatDateISO', () => {
    it('should format date as YYYY-MM-DD', () => {
      const date = new Date('2026-01-09T12:00:00');
      expect(formatDateISO(date)).toBe('2026-01-09');
    });

    it('should handle single digit months and days', () => {
      const date = new Date('2026-03-05T12:00:00');
      expect(formatDateISO(date)).toBe('2026-03-05');
    });

    it('should handle end of year', () => {
      // Use noon to avoid timezone edge cases with toISOString()
      const date = new Date('2026-12-31T12:00:00');
      expect(formatDateISO(date)).toBe('2026-12-31');
    });

    it('should handle start of year', () => {
      // Use noon to avoid timezone edge cases with toISOString()
      const date = new Date('2026-01-01T12:00:00');
      expect(formatDateISO(date)).toBe('2026-01-01');
    });
  });

  describe('startOfDay', () => {
    it('should set time to midnight', () => {
      const date = new Date('2026-01-09T15:30:45.500');
      const result = startOfDay(date);

      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
      expect(result.getSeconds()).toBe(0);
      expect(result.getMilliseconds()).toBe(0);
    });

    it('should preserve the date', () => {
      const date = new Date('2026-01-09T15:30:45');
      const result = startOfDay(date);

      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(0);
      expect(result.getDate()).toBe(9);
    });

    it('should not mutate original date', () => {
      const original = new Date('2026-01-09T15:30:45');
      const originalTime = original.getTime();

      startOfDay(original);

      expect(original.getTime()).toBe(originalTime);
    });

    it('should handle already midnight', () => {
      const midnight = new Date('2026-01-09T00:00:00.000');
      const result = startOfDay(midnight);

      expect(result.getTime()).toBe(midnight.getTime());
    });
  });

  describe('endOfDay', () => {
    it('should set time to 23:59:59.999', () => {
      const date = new Date('2026-01-09T10:00:00');
      const result = endOfDay(date);

      expect(result.getHours()).toBe(23);
      expect(result.getMinutes()).toBe(59);
      expect(result.getSeconds()).toBe(59);
      expect(result.getMilliseconds()).toBe(999);
    });

    it('should preserve the date', () => {
      const date = new Date('2026-01-09T10:00:00');
      const result = endOfDay(date);

      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(0);
      expect(result.getDate()).toBe(9);
    });

    it('should not mutate original date', () => {
      const original = new Date('2026-01-09T10:00:00');
      const originalTime = original.getTime();

      endOfDay(original);

      expect(original.getTime()).toBe(originalTime);
    });
  });

  describe('startOfWeek', () => {
    it('should return Monday for a mid-week date', () => {
      // Wednesday January 8, 2026
      const wednesday = new Date('2026-01-08T12:00:00');
      const result = startOfWeek(wednesday);

      expect(result.getDay()).toBe(1); // Monday
      expect(result.getDate()).toBe(5); // January 5, 2026
    });

    it('should return same day for Monday', () => {
      // Monday January 5, 2026
      const monday = new Date('2026-01-05T12:00:00');
      const result = startOfWeek(monday);

      expect(result.getDay()).toBe(1);
      expect(result.getDate()).toBe(5);
    });

    it('should return previous Monday for Sunday', () => {
      // Sunday January 11, 2026
      const sunday = new Date('2026-01-11T12:00:00');
      const result = startOfWeek(sunday);

      expect(result.getDay()).toBe(1); // Monday
      expect(result.getDate()).toBe(5); // January 5, 2026
    });

    it('should set time to midnight', () => {
      const date = new Date('2026-01-08T15:30:00');
      const result = startOfWeek(date);

      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
      expect(result.getSeconds()).toBe(0);
    });

    it('should handle week crossing month boundary', () => {
      // Friday January 2, 2026
      const friday = new Date('2026-01-02T12:00:00');
      const result = startOfWeek(friday);

      // Monday December 29, 2025
      expect(result.getFullYear()).toBe(2025);
      expect(result.getMonth()).toBe(11); // December
      expect(result.getDate()).toBe(29);
    });
  });

  describe('startOfMonth', () => {
    it('should return first day of month', () => {
      const date = new Date('2026-01-15T12:00:00');
      const result = startOfMonth(date);

      expect(result.getDate()).toBe(1);
      expect(result.getMonth()).toBe(0);
      expect(result.getFullYear()).toBe(2026);
    });

    it('should set time to midnight', () => {
      const date = new Date('2026-01-15T15:30:45');
      const result = startOfMonth(date);

      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
      expect(result.getSeconds()).toBe(0);
    });

    it('should handle first day of month', () => {
      const firstDay = new Date('2026-03-01T12:00:00');
      const result = startOfMonth(firstDay);

      expect(result.getDate()).toBe(1);
      expect(result.getMonth()).toBe(2); // March
    });

    it('should handle last day of month', () => {
      const lastDay = new Date('2026-01-31T12:00:00');
      const result = startOfMonth(lastDay);

      expect(result.getDate()).toBe(1);
    });

    it('should not mutate original date', () => {
      const original = new Date('2026-01-15T12:00:00');
      const originalTime = original.getTime();

      startOfMonth(original);

      expect(original.getTime()).toBe(originalTime);
    });
  });

  describe('addDays', () => {
    it('should add positive days', () => {
      const date = new Date('2026-01-09T12:00:00');
      const result = addDays(date, 5);

      expect(result.getDate()).toBe(14);
      expect(result.getMonth()).toBe(0);
    });

    it('should subtract days with negative value', () => {
      const date = new Date('2026-01-09T12:00:00');
      const result = addDays(date, -5);

      expect(result.getDate()).toBe(4);
    });

    it('should handle month overflow', () => {
      const date = new Date('2026-01-30T12:00:00');
      const result = addDays(date, 5);

      expect(result.getDate()).toBe(4);
      expect(result.getMonth()).toBe(1); // February
    });

    it('should handle year overflow', () => {
      const date = new Date('2025-12-30T12:00:00');
      const result = addDays(date, 5);

      expect(result.getDate()).toBe(4);
      expect(result.getMonth()).toBe(0);
      expect(result.getFullYear()).toBe(2026);
    });

    it('should handle zero days', () => {
      const date = new Date('2026-01-09T12:00:00');
      const result = addDays(date, 0);

      expect(result.getDate()).toBe(9);
    });

    it('should not mutate original date', () => {
      const original = new Date('2026-01-09T12:00:00');
      const originalTime = original.getTime();

      addDays(original, 5);

      expect(original.getTime()).toBe(originalTime);
    });
  });

  describe('addWeeks', () => {
    it('should add positive weeks', () => {
      const date = new Date('2026-01-09T12:00:00');
      const result = addWeeks(date, 2);

      expect(result.getDate()).toBe(23);
      expect(result.getMonth()).toBe(0);
    });

    it('should subtract weeks with negative value', () => {
      const date = new Date('2026-01-23T12:00:00');
      const result = addWeeks(date, -2);

      expect(result.getDate()).toBe(9);
    });

    it('should handle month overflow', () => {
      const date = new Date('2026-01-25T12:00:00');
      const result = addWeeks(date, 2);

      expect(result.getDate()).toBe(8);
      expect(result.getMonth()).toBe(1); // February
    });

    it('should handle zero weeks', () => {
      const date = new Date('2026-01-09T12:00:00');
      const result = addWeeks(date, 0);

      expect(result.getDate()).toBe(9);
    });
  });

  describe('addMonths', () => {
    it('should add positive months', () => {
      const date = new Date('2026-01-15T12:00:00');
      const result = addMonths(date, 3);

      expect(result.getMonth()).toBe(3); // April
      expect(result.getDate()).toBe(15);
    });

    it('should subtract months with negative value', () => {
      const date = new Date('2026-04-15T12:00:00');
      const result = addMonths(date, -3);

      expect(result.getMonth()).toBe(0); // January
    });

    it('should handle year overflow', () => {
      const date = new Date('2026-10-15T12:00:00');
      const result = addMonths(date, 5);

      expect(result.getMonth()).toBe(2); // March
      expect(result.getFullYear()).toBe(2027);
    });

    it('should handle year underflow', () => {
      const date = new Date('2026-03-15T12:00:00');
      const result = addMonths(date, -5);

      expect(result.getMonth()).toBe(9); // October
      expect(result.getFullYear()).toBe(2025);
    });

    it('should handle end of month edge case', () => {
      // January 31 + 1 month = February 28/29
      const date = new Date('2026-01-31T12:00:00');
      const result = addMonths(date, 1);

      // JavaScript Date handles this by rolling over to March 3
      expect(result.getMonth()).toBe(2); // March (overflow)
    });

    it('should not mutate original date', () => {
      const original = new Date('2026-01-15T12:00:00');
      const originalTime = original.getTime();

      addMonths(original, 3);

      expect(original.getTime()).toBe(originalTime);
    });
  });

  describe('getDayName', () => {
    it('should return sunday for 0', () => {
      expect(getDayName(0)).toBe('sunday');
    });

    it('should return monday for 1', () => {
      expect(getDayName(1)).toBe('monday');
    });

    it('should return tuesday for 2', () => {
      expect(getDayName(2)).toBe('tuesday');
    });

    it('should return wednesday for 3', () => {
      expect(getDayName(3)).toBe('wednesday');
    });

    it('should return thursday for 4', () => {
      expect(getDayName(4)).toBe('thursday');
    });

    it('should return friday for 5', () => {
      expect(getDayName(5)).toBe('friday');
    });

    it('should return saturday for 6', () => {
      expect(getDayName(6)).toBe('saturday');
    });
  });

  describe('daysInMonth', () => {
    it('should return 31 for January', () => {
      const jan = new Date('2026-01-15');
      expect(daysInMonth(jan)).toBe(31);
    });

    it('should return 28 for February in non-leap year', () => {
      const feb = new Date('2026-02-15'); // 2026 is not a leap year
      expect(daysInMonth(feb)).toBe(28);
    });

    it('should return 29 for February in leap year', () => {
      const feb = new Date('2024-02-15'); // 2024 is a leap year
      expect(daysInMonth(feb)).toBe(29);
    });

    it('should return 30 for April', () => {
      const apr = new Date('2026-04-15');
      expect(daysInMonth(apr)).toBe(30);
    });

    it('should return 31 for December', () => {
      const dec = new Date('2026-12-15');
      expect(daysInMonth(dec)).toBe(31);
    });

    it('should return 30 for September', () => {
      const sep = new Date('2026-09-15');
      expect(daysInMonth(sep)).toBe(30);
    });
  });

  describe('isLeapYear', () => {
    it('should return true for year divisible by 4', () => {
      expect(isLeapYear(2024)).toBe(true);
      expect(isLeapYear(2028)).toBe(true);
    });

    it('should return false for year divisible by 100 but not 400', () => {
      expect(isLeapYear(1900)).toBe(false);
      expect(isLeapYear(2100)).toBe(false);
    });

    it('should return true for year divisible by 400', () => {
      expect(isLeapYear(2000)).toBe(true);
      expect(isLeapYear(2400)).toBe(true);
    });

    it('should return false for regular non-leap year', () => {
      expect(isLeapYear(2026)).toBe(false);
      expect(isLeapYear(2025)).toBe(false);
      expect(isLeapYear(2027)).toBe(false);
    });
  });

  describe('getRelativeDateLabel', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-09T12:00:00'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should return "Today" for today', () => {
      const today = new Date('2026-01-09T15:30:00');
      expect(getRelativeDateLabel(today)).toBe('Today');
    });

    it('should return "Today" for today timestamp', () => {
      const today = new Date('2026-01-09T08:00:00').getTime();
      expect(getRelativeDateLabel(today)).toBe('Today');
    });

    it('should return "Yesterday" for yesterday', () => {
      const yesterday = new Date('2026-01-08T15:30:00');
      expect(getRelativeDateLabel(yesterday)).toBe('Yesterday');
    });

    it('should return "Yesterday" for yesterday timestamp', () => {
      const yesterday = new Date('2026-01-08T10:00:00').getTime();
      expect(getRelativeDateLabel(yesterday)).toBe('Yesterday');
    });

    it('should return formatted date for older dates', () => {
      const oldDate = new Date('2026-01-05T12:00:00');
      const result = getRelativeDateLabel(oldDate);

      expect(result).not.toBe('Today');
      expect(result).not.toBe('Yesterday');
      expect(result).toContain('Jan');
      expect(result).toContain('5');
    });

    it('should return formatted date for future dates', () => {
      const futureDate = new Date('2026-01-15T12:00:00');
      const result = getRelativeDateLabel(futureDate);

      expect(result).not.toBe('Today');
      expect(result).not.toBe('Yesterday');
      expect(result).toContain('Jan');
      expect(result).toContain('15');
    });

    it('should handle timestamp for older dates', () => {
      const oldTimestamp = new Date('2025-12-25T12:00:00').getTime();
      const result = getRelativeDateLabel(oldTimestamp);

      expect(result).toContain('Dec');
      expect(result).toContain('25');
    });
  });
});
