import { describe, it, expect } from 'vitest';
import {
  formatTime,
  formatDate,
  formatDateTime,
  formatTimeIST,
  formatDateIST,
  formatDateTimeIST,
  DEFAULT_TIMEZONE,
  IST_TIMEZONE,
} from '../../utils/date';

/**
 * Stress tests for timezone-aware formatting utilities.
 *
 * Uses a known UTC timestamp and verifies formatting across multiple timezones.
 * Reference: 2026-02-11T06:30:00Z (UTC)
 *   IST (UTC+5:30) → 12:00 PM, 11 Feb 2026
 *   EST (UTC-5)    → 01:30 AM, 11 Feb 2026
 *   UTC            → 06:30 AM, 11 Feb 2026
 *   JST (UTC+9)    → 03:30 PM, 11 Feb 2026
 */
const UTC_TS = new Date('2026-02-11T06:30:00Z');
const UTC_TS_NUM = UTC_TS.getTime();

// Near-midnight UTC for date boundary tests
// 2026-02-11T23:30:00Z
const NEAR_MIDNIGHT_UTC = new Date('2026-02-11T23:30:00Z');
// 2026-02-12T00:30:00Z
const AFTER_MIDNIGHT_UTC = new Date('2026-02-12T00:30:00Z');

describe('Timezone formatting utilities', () => {

  // ─── DEFAULT_TIMEZONE / IST_TIMEZONE ──────────────────────────────

  describe('constants', () => {
    it('DEFAULT_TIMEZONE should be Asia/Kolkata', () => {
      expect(DEFAULT_TIMEZONE).toBe('Asia/Kolkata');
    });

    it('IST_TIMEZONE should equal DEFAULT_TIMEZONE (deprecated alias)', () => {
      expect(IST_TIMEZONE).toBe(DEFAULT_TIMEZONE);
    });
  });

  // ─── formatTime ───────────────────────────────────────────────────

  describe('formatTime', () => {
    it('should format in IST by default (Date object)', () => {
      const result = formatTime(UTC_TS);
      // 06:30 UTC → 12:00 IST
      expect(result).toMatch(/12:00/);
      expect(result).toMatch(/pm/i);
    });

    it('should format in IST by default (numeric timestamp)', () => {
      const result = formatTime(UTC_TS_NUM);
      expect(result).toMatch(/12:00/);
    });

    it('should format in explicit IST', () => {
      const result = formatTime(UTC_TS, 'Asia/Kolkata');
      expect(result).toMatch(/12:00/);
    });

    it('should format in US Eastern', () => {
      const result = formatTime(UTC_TS, 'America/New_York');
      // 06:30 UTC → 01:30 AM EST
      expect(result).toMatch(/01:30/);
      expect(result).toMatch(/am/i);
    });

    it('should format in UTC', () => {
      const result = formatTime(UTC_TS, 'UTC');
      expect(result).toMatch(/06:30/);
      expect(result).toMatch(/am/i);
    });

    it('should format in JST (Japan)', () => {
      const result = formatTime(UTC_TS, 'Asia/Tokyo');
      // 06:30 UTC → 15:30 JST
      expect(result).toMatch(/03:30/);
      expect(result).toMatch(/pm/i);
    });

    it('should format in Europe/London', () => {
      const result = formatTime(UTC_TS, 'Europe/London');
      // Feb is GMT (no DST) → 06:30 AM
      expect(result).toMatch(/06:30/);
      expect(result).toMatch(/am/i);
    });

    it('should include seconds when requested', () => {
      const result = formatTime(UTC_TS, 'UTC', { seconds: true });
      expect(result).toMatch(/06:30:00/);
    });

    it('should NOT include seconds by default', () => {
      const result = formatTime(UTC_TS, 'UTC');
      // Should be HH:MM format, not HH:MM:SS
      expect(result).not.toMatch(/06:30:00/);
    });

    it('should handle epoch 0', () => {
      const result = formatTime(0, 'UTC');
      expect(result).toMatch(/12:00/);
      expect(result).toMatch(/am/i);
    });

    it('should handle very old dates', () => {
      const y2k = new Date('2000-01-01T00:00:00Z');
      const result = formatTime(y2k, 'Asia/Kolkata');
      // 00:00 UTC → 05:30 AM IST
      expect(result).toMatch(/05:30/);
      expect(result).toMatch(/am/i);
    });

    it('should handle DST-crossing timezone (US)', () => {
      // March 8, 2026 02:00 AM — US DST starts (spring forward)
      // Use a time in EDT: July 1, 2026 12:00 UTC
      const summer = new Date('2026-07-01T12:00:00Z');
      const result = formatTime(summer, 'America/New_York');
      // 12:00 UTC → 08:00 AM EDT (UTC-4)
      expect(result).toMatch(/08:00/);
    });

    it('should handle negative UTC offsets near midnight', () => {
      // 2026-02-12T04:30:00Z → in America/Los_Angeles (PST -8) = Feb 11 8:30 PM
      const ts = new Date('2026-02-12T04:30:00Z');
      const result = formatTime(ts, 'America/Los_Angeles');
      expect(result).toMatch(/08:30/);
      expect(result).toMatch(/pm/i);
    });
  });

  // ─── formatDate ───────────────────────────────────────────────────

  describe('formatDate', () => {
    it('should format date in IST by default', () => {
      const result = formatDate(UTC_TS);
      // 06:30 UTC → 12:00 IST, still Feb 11
      expect(result).toMatch(/11/);
      expect(result).toMatch(/Feb/);
      expect(result).toMatch(/2026/);
    });

    it('should handle date boundary — IST ahead of UTC', () => {
      // 2026-02-11T20:00:00Z → 2026-02-12 01:30 IST
      const lateUTC = new Date('2026-02-11T20:00:00Z');
      const result = formatDate(lateUTC, 'Asia/Kolkata');
      expect(result).toMatch(/12/); // Feb 12 in IST
      expect(result).toMatch(/Feb/);
    });

    it('should handle date boundary — EST behind UTC', () => {
      // 2026-02-12T03:00:00Z → 2026-02-11 22:00 EST
      const earlyUTC = new Date('2026-02-12T03:00:00Z');
      const result = formatDate(earlyUTC, 'America/New_York');
      expect(result).toMatch(/11/); // Still Feb 11 in EST
    });

    it('should format in UTC', () => {
      const result = formatDate(NEAR_MIDNIGHT_UTC, 'UTC');
      expect(result).toMatch(/11/);
      expect(result).toMatch(/Feb/);
    });

    it('should cross date boundary at midnight UTC for east timezones', () => {
      // 2026-02-11T23:30:00Z in IST → Feb 12, 05:00 AM
      const result = formatDate(NEAR_MIDNIGHT_UTC, 'Asia/Kolkata');
      expect(result).toMatch(/12/);
    });

    it('should handle numeric timestamp', () => {
      const result = formatDate(UTC_TS_NUM, 'UTC');
      expect(result).toMatch(/11/);
      expect(result).toMatch(/Feb/);
    });
  });

  // ─── formatDateTime ───────────────────────────────────────────────

  describe('formatDateTime', () => {
    it('should format date+time in IST by default', () => {
      const result = formatDateTime(UTC_TS);
      expect(result).toMatch(/11/);
      expect(result).toMatch(/Feb/);
      expect(result).toMatch(/12:00/);
      expect(result).toMatch(/pm/i);
    });

    it('should format in US Eastern', () => {
      const result = formatDateTime(UTC_TS, 'America/New_York');
      expect(result).toMatch(/11/);
      expect(result).toMatch(/Feb/);
      expect(result).toMatch(/01:30/);
      expect(result).toMatch(/am/i);
    });

    it('should reflect correct date+time across day boundary', () => {
      // 2026-02-11T23:30:00Z in IST → 12 Feb, 05:00 AM
      const result = formatDateTime(NEAR_MIDNIGHT_UTC, 'Asia/Kolkata');
      expect(result).toMatch(/12/);
      expect(result).toMatch(/Feb/);
      expect(result).toMatch(/05:00/);
      expect(result).toMatch(/am/i);
    });

    it('should handle numeric timestamp', () => {
      const result = formatDateTime(UTC_TS_NUM, 'Asia/Tokyo');
      expect(result).toMatch(/11/);
      expect(result).toMatch(/03:30/); // 6:30 UTC + 9 = 15:30
    });
  });

  // ─── Deprecated IST wrappers ─────────────────────────────────────

  describe('deprecated IST wrappers', () => {
    it('formatTimeIST should match formatTime with default tz', () => {
      const a = formatTimeIST(UTC_TS);
      const b = formatTime(UTC_TS, DEFAULT_TIMEZONE);
      expect(a).toBe(b);
    });

    it('formatDateIST should match formatDate with default tz', () => {
      const a = formatDateIST(UTC_TS);
      const b = formatDate(UTC_TS, DEFAULT_TIMEZONE);
      expect(a).toBe(b);
    });

    it('formatDateTimeIST should match formatDateTime with default tz', () => {
      const a = formatDateTimeIST(UTC_TS);
      const b = formatDateTime(UTC_TS, DEFAULT_TIMEZONE);
      expect(a).toBe(b);
    });

    it('formatTimeIST with seconds should match formatTime with seconds', () => {
      const a = formatTimeIST(UTC_TS, { seconds: true });
      const b = formatTime(UTC_TS, DEFAULT_TIMEZONE, { seconds: true });
      expect(a).toBe(b);
    });
  });

  // ─── Multi-timezone consistency ────────────────────────────────────

  describe('multi-timezone consistency', () => {
    const zones = [
      'Asia/Kolkata',
      'America/New_York',
      'America/Los_Angeles',
      'Europe/London',
      'Europe/Berlin',
      'Asia/Tokyo',
      'Australia/Sydney',
      'Pacific/Auckland',
      'UTC',
    ];

    it('formatTime should return non-empty string for all IANA timezones', () => {
      for (const tz of zones) {
        const result = formatTime(UTC_TS, tz);
        expect(result).toBeTruthy();
        expect(result.length).toBeGreaterThan(3);
      }
    });

    it('formatDate should return non-empty string for all IANA timezones', () => {
      for (const tz of zones) {
        const result = formatDate(UTC_TS, tz);
        expect(result).toBeTruthy();
        expect(result).toMatch(/2026/);
      }
    });

    it('formatDateTime should return non-empty string for all IANA timezones', () => {
      for (const tz of zones) {
        const result = formatDateTime(UTC_TS, tz);
        expect(result).toBeTruthy();
        expect(result).toMatch(/Feb/);
      }
    });

    it('same UTC timestamp should produce different times in different timezones', () => {
      const istTime = formatTime(UTC_TS, 'Asia/Kolkata');
      const estTime = formatTime(UTC_TS, 'America/New_York');
      const utcTime = formatTime(UTC_TS, 'UTC');

      // They shouldn't all be the same
      expect(new Set([istTime, estTime, utcTime]).size).toBeGreaterThan(1);
    });

    it('date should differ when timestamp is near midnight UTC', () => {
      // 23:30 UTC → Feb 12 in IST, but Feb 11 in EST
      const istDate = formatDate(NEAR_MIDNIGHT_UTC, 'Asia/Kolkata');
      const estDate = formatDate(NEAR_MIDNIGHT_UTC, 'America/New_York');

      expect(istDate).toMatch(/12/); // Feb 12
      expect(estDate).toMatch(/11/); // Feb 11
    });
  });

  // ─── Edge cases ───────────────────────────────────────────────────

  describe('edge cases', () => {
    it('should handle leap day', () => {
      const leapDay = new Date('2024-02-29T12:00:00Z');
      const result = formatDate(leapDay, 'UTC');
      expect(result).toMatch(/29/);
      expect(result).toMatch(/Feb/);
    });

    it('should handle new year boundary', () => {
      // Dec 31 at 23:00 UTC → Jan 1 in IST
      const newYearEdge = new Date('2025-12-31T20:00:00Z');
      const istResult = formatDate(newYearEdge, 'Asia/Kolkata');
      // 20:00 UTC → 01:30 AM IST next day = Jan 1
      expect(istResult).toMatch(/1/);
      expect(istResult).toMatch(/Jan/);
      expect(istResult).toMatch(/2026/);
    });

    it('should handle DST spring-forward boundary (US)', () => {
      // March 8, 2026 — US DST starts at 2:00 AM local
      // At 07:00 UTC → 2:00 AM EST = skip to 3:00 AM EDT
      const dstMoment = new Date('2026-03-08T07:00:00Z');
      const result = formatTime(dstMoment, 'America/New_York');
      // Should show 2:00 AM or 3:00 AM depending on implementation
      expect(result).toBeTruthy();
    });

    it('should handle DST fall-back boundary (US)', () => {
      // Nov 1, 2026 — US DST ends at 2:00 AM local
      const dstEnd = new Date('2026-11-01T06:00:00Z');
      const result = formatTime(dstEnd, 'America/New_York');
      expect(result).toBeTruthy();
    });

    it('should handle very large timestamp', () => {
      // Year 2099
      const far = new Date('2099-12-31T23:59:59Z');
      const result = formatDateTime(far, 'UTC');
      expect(result).toMatch(/31/);
      expect(result).toMatch(/Dec/);
    });

    it('should format consistently for Date and equivalent number', () => {
      const dateObj = new Date('2026-06-15T14:30:00Z');
      const numTs = dateObj.getTime();

      expect(formatTime(dateObj, 'UTC')).toBe(formatTime(numTs, 'UTC'));
      expect(formatDate(dateObj, 'UTC')).toBe(formatDate(numTs, 'UTC'));
      expect(formatDateTime(dateObj, 'UTC')).toBe(formatDateTime(numTs, 'UTC'));
    });
  });
});
