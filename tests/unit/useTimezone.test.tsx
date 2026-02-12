import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';

// ─── Mock useData from DataContext ───────────────────────────────────
const mockStores: any[] = [];
vi.mock('../../src/contexts', () => ({
  useData: () => ({ stores: mockStores }),
}));

// Import after mocks
import { useTimezone } from '../../src/hooks/useTimezone';
import { DEFAULT_TIMEZONE } from '../../utils/date';

function setStores(stores: any[]) {
  mockStores.length = 0;
  mockStores.push(...stores);
}

describe('useTimezone hook', () => {
  beforeEach(() => {
    setStores([]);
  });

  // ─── Timezone resolution ──────────────────────────────────────────

  describe('timezone resolution', () => {
    it('should return DEFAULT_TIMEZONE when no stores exist', () => {
      const { result } = renderHook(() => useTimezone());
      expect(result.current.tz).toBe(DEFAULT_TIMEZONE);
    });

    it('should return DEFAULT_TIMEZONE when stores have no timezone field', () => {
      setStores([{ id: 's1', name: 'Store A' }]);
      const { result } = renderHook(() => useTimezone());
      expect(result.current.tz).toBe(DEFAULT_TIMEZONE);
    });

    it('should return first store timezone when no storeId is given', () => {
      setStores([
        { id: 's1', name: 'Store A', timezone: 'America/New_York' },
        { id: 's2', name: 'Store B', timezone: 'Europe/London' },
      ]);
      const { result } = renderHook(() => useTimezone());
      expect(result.current.tz).toBe('America/New_York');
    });

    it('should resolve timezone for specific storeId by id', () => {
      setStores([
        { id: 's1', name: 'Store A', timezone: 'America/New_York' },
        { id: 's2', name: 'Store B', timezone: 'Europe/London' },
      ]);
      const { result } = renderHook(() => useTimezone('s2'));
      expect(result.current.tz).toBe('Europe/London');
    });

    it('should resolve timezone for specific storeId by storeId field', () => {
      setStores([
        { id: 'x', storeId: 'store-100', name: 'Store A', timezone: 'Asia/Tokyo' },
      ]);
      const { result } = renderHook(() => useTimezone('store-100'));
      expect(result.current.tz).toBe('Asia/Tokyo');
    });

    it('should fall back to first store timezone when storeId not found', () => {
      setStores([
        { id: 's1', name: 'Store A', timezone: 'America/Chicago' },
      ]);
      const { result } = renderHook(() => useTimezone('non-existent'));
      expect(result.current.tz).toBe('America/Chicago');
    });

    it('should fall back to DEFAULT_TIMEZONE when storeId not found and no stores', () => {
      const { result } = renderHook(() => useTimezone('non-existent'));
      expect(result.current.tz).toBe(DEFAULT_TIMEZONE);
    });

    it('should fall back to DEFAULT if matched store has no timezone', () => {
      setStores([
        { id: 's1', name: 'Store A' }, // no timezone
      ]);
      const { result } = renderHook(() => useTimezone('s1'));
      expect(result.current.tz).toBe(DEFAULT_TIMEZONE);
    });
  });

  // ─── Formatting functions ─────────────────────────────────────────

  describe('formatting functions', () => {
    const UTC_TS = new Date('2026-02-11T06:30:00Z');

    beforeEach(() => {
      setStores([
        { id: 's1', name: 'IST Store', timezone: 'Asia/Kolkata' },
        { id: 's2', name: 'EST Store', timezone: 'America/New_York' },
      ]);
    });

    it('fmtTime should use resolved timezone (IST)', () => {
      const { result } = renderHook(() => useTimezone('s1'));
      const time = result.current.fmtTime(UTC_TS);
      // 06:30 UTC → 12:00 PM IST
      expect(time).toMatch(/12:00/);
    });

    it('fmtTime should use resolved timezone (EST)', () => {
      const { result } = renderHook(() => useTimezone('s2'));
      const time = result.current.fmtTime(UTC_TS);
      // 06:30 UTC → 01:30 AM EST
      expect(time).toMatch(/01:30/);
    });

    it('fmtDate should use resolved timezone', () => {
      const { result } = renderHook(() => useTimezone('s1'));
      const date = result.current.fmtDate(UTC_TS);
      expect(date).toMatch(/11/);
      expect(date).toMatch(/Feb/);
    });

    it('fmtDateTime should use resolved timezone', () => {
      const { result } = renderHook(() => useTimezone('s2'));
      const dt = result.current.fmtDateTime(UTC_TS);
      expect(dt).toMatch(/Feb/);
      expect(dt).toMatch(/01:30/);
    });

    it('fmtTime should accept numeric timestamps', () => {
      const { result } = renderHook(() => useTimezone('s1'));
      const time = result.current.fmtTime(UTC_TS.getTime());
      expect(time).toMatch(/12:00/);
    });
  });

  // ─── Format options objects ─────────────────────────────────────

  describe('format options', () => {
    it('timeFormatOptions should contain timezone', () => {
      setStores([{ id: 's1', timezone: 'Asia/Tokyo' }]);
      const { result } = renderHook(() => useTimezone('s1'));

      expect(result.current.timeFormatOptions).toEqual({
        timeZone: 'Asia/Tokyo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    });

    it('dateFormatOptions should contain timezone', () => {
      setStores([{ id: 's1', timezone: 'Europe/Berlin' }]);
      const { result } = renderHook(() => useTimezone('s1'));

      expect(result.current.dateFormatOptions).toEqual({
        timeZone: 'Europe/Berlin',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    });

    it('options should reflect timezone from matched store', () => {
      setStores([{ id: 's1', timezone: 'UTC' }]);
      const { result } = renderHook(() => useTimezone('s1'));
      expect(result.current.timeFormatOptions.timeZone).toBe('UTC');

      // Render with a different store that has a different timezone
      setStores([
        { id: 's1', timezone: 'UTC' },
        { id: 's2', timezone: 'Pacific/Auckland' },
      ]);
      const { result: result2 } = renderHook(() => useTimezone('s2'));
      expect(result2.current.timeFormatOptions.timeZone).toBe('Pacific/Auckland');
    });
  });

  // ─── Multi-store scenarios ─────────────────────────────────────────

  describe('multi-store scenarios', () => {
    it('should handle switching between stores with different timezones', () => {
      setStores([
        { id: 'india', timezone: 'Asia/Kolkata' },
        { id: 'usa', timezone: 'America/New_York' },
        { id: 'japan', timezone: 'Asia/Tokyo' },
      ]);

      const { result: r1 } = renderHook(() => useTimezone('india'));
      const { result: r2 } = renderHook(() => useTimezone('usa'));
      const { result: r3 } = renderHook(() => useTimezone('japan'));

      expect(r1.current.tz).toBe('Asia/Kolkata');
      expect(r2.current.tz).toBe('America/New_York');
      expect(r3.current.tz).toBe('Asia/Tokyo');

      // Same time should produce different outputs
      const ts = new Date('2026-06-15T12:00:00Z');
      const t1 = r1.current.fmtTime(ts);
      const t2 = r2.current.fmtTime(ts);
      const t3 = r3.current.fmtTime(ts);

      expect(new Set([t1, t2, t3]).size).toBe(3); // all different
    });

    it('should handle stores where only some have timezone', () => {
      setStores([
        { id: 's1', name: 'No TZ' },
        { id: 's2', name: 'Has TZ', timezone: 'Europe/Paris' },
      ]);

      const { result: r1 } = renderHook(() => useTimezone('s1'));
      const { result: r2 } = renderHook(() => useTimezone('s2'));

      // s1 has no tz → falls back to first store that has tz? No — falls back to DEFAULT
      expect(r1.current.tz).toBe(DEFAULT_TIMEZONE);
      expect(r2.current.tz).toBe('Europe/Paris');
    });
  });

  // ─── Edge cases ───────────────────────────────────────────────────

  describe('edge cases', () => {
    it('should handle undefined storeId', () => {
      setStores([{ id: 's1', timezone: 'UTC' }]);
      const { result } = renderHook(() => useTimezone(undefined));
      expect(result.current.tz).toBe('UTC'); // first store
    });

    it('should handle empty string storeId', () => {
      setStores([{ id: 's1', timezone: 'UTC' }]);
      const { result } = renderHook(() => useTimezone(''));
      // Empty string is falsy, so no storeId match → first store
      expect(result.current.tz).toBe('UTC');
    });

    it('should return stable references (memoization)', () => {
      setStores([{ id: 's1', timezone: 'UTC' }]);
      const { result, rerender } = renderHook(() => useTimezone('s1'));

      const fmtTime1 = result.current.fmtTime;
      const fmtDate1 = result.current.fmtDate;

      rerender();

      // Functions should be referentially stable (useCallback)
      expect(result.current.fmtTime).toBe(fmtTime1);
      expect(result.current.fmtDate).toBe(fmtDate1);
    });
  });
});
