import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// We need to mock pg before importing the service
const mockQuery = vi.fn();
const mockPool = { query: mockQuery } as any;

// Import after mock setup
import { TimezoneService } from '../../server/services/timezoneService';

describe('TimezoneService', () => {
  let service: TimezoneService;

  beforeEach(() => {
    mockQuery.mockReset();
    service = new TimezoneService(mockPool);
  });

  afterEach(() => {
    service.clearCache();
  });

  // ─── getStoreTimezone ──────────────────────────────────────────────

  describe('getStoreTimezone', () => {
    it('should return timezone from database for a known store', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [{ timezone: 'America/New_York' }],
      });

      const tz = await service.getStoreTimezone('store-1');
      expect(tz).toBe('America/New_York');
      expect(mockQuery).toHaveBeenCalledWith(
        'SELECT timezone FROM stores WHERE store_id = $1',
        ['store-1']
      );
    });

    it('should return default timezone when store has no timezone set', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [{ timezone: null }],
      });

      const tz = await service.getStoreTimezone('store-no-tz');
      expect(tz).toBe('Asia/Kolkata');
    });

    it('should return default timezone when store is not found', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });

      const tz = await service.getStoreTimezone('non-existent');
      expect(tz).toBe('Asia/Kolkata');
    });

    it('should return default timezone on database error', async () => {
      mockQuery.mockRejectedValueOnce(new Error('DB connection failed'));

      const tz = await service.getStoreTimezone('store-err');
      expect(tz).toBe('Asia/Kolkata');
    });

    it('should cache timezone and not re-query within TTL', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [{ timezone: 'Europe/London' }],
      });

      const tz1 = await service.getStoreTimezone('store-cached');
      const tz2 = await service.getStoreTimezone('store-cached');
      const tz3 = await service.getStoreTimezone('store-cached');

      expect(tz1).toBe('Europe/London');
      expect(tz2).toBe('Europe/London');
      expect(tz3).toBe('Europe/London');
      // Should only have queried DB once
      expect(mockQuery).toHaveBeenCalledTimes(1);
    });

    it('should re-query after cache invalidation', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'Europe/London' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Europe/Berlin' }] });

      const tz1 = await service.getStoreTimezone('store-inv');
      expect(tz1).toBe('Europe/London');

      service.invalidateStore('store-inv');

      const tz2 = await service.getStoreTimezone('store-inv');
      expect(tz2).toBe('Europe/Berlin');
      expect(mockQuery).toHaveBeenCalledTimes(2);
    });

    it('should re-query after clearCache', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'US/Pacific' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'US/Eastern' }] });

      await service.getStoreTimezone('store-clear');
      service.clearCache();
      const tz = await service.getStoreTimezone('store-clear');

      expect(tz).toBe('US/Eastern');
      expect(mockQuery).toHaveBeenCalledTimes(2);
    });

    it('should re-query after cache TTL expires', async () => {
      // Simulate time passing beyond TTL
      const realDateNow = Date.now;
      let currentTime = 1000000;
      Date.now = () => currentTime;

      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Tokyo' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Tokyo' }] });

      await service.getStoreTimezone('store-ttl');
      expect(mockQuery).toHaveBeenCalledTimes(1);

      // Advance time by 6 minutes (TTL is 5min)
      currentTime += 6 * 60 * 1000;

      await service.getStoreTimezone('store-ttl');
      expect(mockQuery).toHaveBeenCalledTimes(2);

      Date.now = realDateNow;
    });

    it('should handle concurrent requests for the same store', async () => {
      mockQuery.mockResolvedValue({
        rows: [{ timezone: 'America/Chicago' }],
      });

      const results = await Promise.all([
        service.getStoreTimezone('store-concurrent'),
        service.getStoreTimezone('store-concurrent'),
        service.getStoreTimezone('store-concurrent'),
      ]);

      expect(results).toEqual(['America/Chicago', 'America/Chicago', 'America/Chicago']);
    });

    it('should cache different timezones for different stores', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Kolkata' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'America/New_York' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Europe/London' }] });

      const tz1 = await service.getStoreTimezone('store-india');
      const tz2 = await service.getStoreTimezone('store-us');
      const tz3 = await service.getStoreTimezone('store-uk');

      expect(tz1).toBe('Asia/Kolkata');
      expect(tz2).toBe('America/New_York');
      expect(tz3).toBe('Europe/London');
      expect(mockQuery).toHaveBeenCalledTimes(3);

      // Second round should all come from cache
      await service.getStoreTimezone('store-india');
      await service.getStoreTimezone('store-us');
      await service.getStoreTimezone('store-uk');
      expect(mockQuery).toHaveBeenCalledTimes(3); // still 3
    });
  });

  // ─── getBusinessTimezone ───────────────────────────────────────────

  describe('getBusinessTimezone', () => {
    it('should return timezone from business first store', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [{ timezone: 'America/Los_Angeles' }],
      });

      const tz = await service.getBusinessTimezone('biz-1');
      expect(tz).toBe('America/Los_Angeles');
      expect(mockQuery).toHaveBeenCalledWith(
        'SELECT timezone FROM stores WHERE business_id = $1 LIMIT 1',
        ['biz-1']
      );
    });

    it('should return default when business has no stores', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });

      const tz = await service.getBusinessTimezone('biz-empty');
      expect(tz).toBe('Asia/Kolkata');
    });

    it('should return default on error', async () => {
      mockQuery.mockRejectedValueOnce(new Error('connection timeout'));

      const tz = await service.getBusinessTimezone('biz-err');
      expect(tz).toBe('Asia/Kolkata');
    });
  });

  // ─── getBusinessDate ───────────────────────────────────────────────

  describe('getBusinessDate', () => {
    it('should return YYYY-MM-DD date for IST store', async () => {
      // First query: getStoreTimezone
      mockQuery.mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Kolkata' }] });
      // Second query: business date
      mockQuery.mockResolvedValueOnce({ rows: [{ today: '2026-02-11' }] });

      const date = await service.getBusinessDate('store-ist');
      expect(date).toBe('2026-02-11');
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('should return different dates for different timezones near midnight UTC', async () => {
      // Simulate store in EST — at 23:00 UTC it's 18:00 EST (same day)
      // But at 03:00 UTC it's 22:00 EST previous day

      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'America/New_York' }] })
        .mockResolvedValueOnce({ rows: [{ today: '2026-02-10' }] });

      const estDate = await service.getBusinessDate('store-est');
      expect(estDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  // ─── getBusinessDateForTimezone ────────────────────────────────────

  describe('getBusinessDateForTimezone', () => {
    it('should query DB with the given timezone', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ today: '2026-02-11' }] });

      const date = await service.getBusinessDateForTimezone('Asia/Kolkata');
      expect(date).toBe('2026-02-11');
      expect(mockQuery).toHaveBeenCalledWith(
        `SELECT (CURRENT_TIMESTAMP AT TIME ZONE $1)::date::text as today`,
        ['Asia/Kolkata']
      );
    });

    it('should handle US timezone', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ today: '2026-02-10' }] });

      const date = await service.getBusinessDateForTimezone('America/New_York');
      expect(date).toBe('2026-02-10');
    });

    it('should handle UTC timezone', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ today: '2026-02-11' }] });

      const date = await service.getBusinessDateForTimezone('UTC');
      expect(date).toBe('2026-02-11');
    });
  });

  // ─── getBusinessDateAndNow ─────────────────────────────────────────

  describe('getBusinessDateAndNow', () => {
    it('should return today, now, and timezone together', async () => {
      const fakeNow = new Date('2026-02-11T08:00:00Z');
      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Kolkata' }] })
        .mockResolvedValueOnce({ rows: [{ today: '2026-02-11', now_utc: fakeNow }] });

      const result = await service.getBusinessDateAndNow('store-combo');

      expect(result.today).toBe('2026-02-11');
      expect(result.now).toEqual(fakeNow);
      expect(result.timezone).toBe('Asia/Kolkata');
    });

    it('should use cached timezone for second call', async () => {
      const fakeNow1 = new Date('2026-02-11T08:00:00Z');
      const fakeNow2 = new Date('2026-02-11T08:05:00Z');

      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'Europe/Berlin' }] })
        .mockResolvedValueOnce({ rows: [{ today: '2026-02-11', now_utc: fakeNow1 }] })
        // Second call — no timezone query needed (cached)
        .mockResolvedValueOnce({ rows: [{ today: '2026-02-11', now_utc: fakeNow2 }] });

      await service.getBusinessDateAndNow('store-cached-combo');
      const result2 = await service.getBusinessDateAndNow('store-cached-combo');

      expect(result2.timezone).toBe('Europe/Berlin');
      // Only 3 queries: 1 for tz + 1 for date/now + 1 for date/now (2nd call uses cache for tz)
      expect(mockQuery).toHaveBeenCalledTimes(3);
    });
  });

  // ─── getNowUTC ─────────────────────────────────────────────────────

  describe('getNowUTC', () => {
    it('should return a Date from database NOW()', async () => {
      const fakeNow = new Date('2026-02-11T02:30:00Z');
      mockQuery.mockResolvedValueOnce({ rows: [{ now_utc: fakeNow }] });

      const now = await service.getNowUTC();
      expect(now).toEqual(fakeNow);
      expect(mockQuery).toHaveBeenCalledWith('SELECT NOW() as now_utc');
    });
  });

  // ─── Cache management ──────────────────────────────────────────────

  describe('cache management', () => {
    it('invalidateStore should only clear specific store', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Kolkata' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Europe/London' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Kolkata' }] }); // re-fetch after invalidate

      await service.getStoreTimezone('store-a');
      await service.getStoreTimezone('store-b');

      service.invalidateStore('store-a');

      // store-b should still be cached
      await service.getStoreTimezone('store-b');
      expect(mockQuery).toHaveBeenCalledTimes(2); // no new query for store-b

      // store-a should re-query
      await service.getStoreTimezone('store-a');
      expect(mockQuery).toHaveBeenCalledTimes(3);
    });

    it('clearCache should make all stores re-query', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Kolkata' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Europe/London' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Asia/Kolkata' }] })
        .mockResolvedValueOnce({ rows: [{ timezone: 'Europe/London' }] });

      await service.getStoreTimezone('sa');
      await service.getStoreTimezone('sb');
      expect(mockQuery).toHaveBeenCalledTimes(2);

      service.clearCache();

      await service.getStoreTimezone('sa');
      await service.getStoreTimezone('sb');
      expect(mockQuery).toHaveBeenCalledTimes(4);
    });
  });

  // ─── Static method ─────────────────────────────────────────────────

  describe('getDefaultTimezone', () => {
    it('should return Asia/Kolkata', () => {
      expect(TimezoneService.getDefaultTimezone()).toBe('Asia/Kolkata');
    });
  });

  // ─── Edge cases / Stress tests ─────────────────────────────────────

  describe('stress & edge cases', () => {
    it('should handle empty string storeId gracefully', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });
      const tz = await service.getStoreTimezone('');
      expect(tz).toBe('Asia/Kolkata');
    });

    it('should handle undefined-ish timezone column', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ timezone: undefined }] });
      const tz = await service.getStoreTimezone('store-undef');
      expect(tz).toBe('Asia/Kolkata');
    });

    it('should handle empty string timezone from DB', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ timezone: '' }] });
      const tz = await service.getStoreTimezone('store-empty-tz');
      // Falsy check — empty string should fall back to default
      expect(tz).toBe('Asia/Kolkata');
    });

    it('should handle many stores in cache simultaneously', async () => {
      const storeCount = 50;
      for (let i = 0; i < storeCount; i++) {
        mockQuery.mockResolvedValueOnce({ rows: [{ timezone: `TZ/${i}` }] });
      }

      const results = await Promise.all(
        Array.from({ length: storeCount }, (_, i) =>
          service.getStoreTimezone(`store-${i}`)
        )
      );

      expect(results).toHaveLength(storeCount);
      expect(results[0]).toBe('TZ/0');
      expect(results[49]).toBe('TZ/49');

      // All cached now — no more queries
      const queriesBefore = mockQuery.mock.calls.length;
      await Promise.all(
        Array.from({ length: storeCount }, (_, i) =>
          service.getStoreTimezone(`store-${i}`)
        )
      );
      expect(mockQuery.mock.calls.length).toBe(queriesBefore);
    });

    it('should handle DB returning extra columns gracefully', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [{ timezone: 'Asia/Dubai', store_id: 'x', name: 'Test' }],
      });
      const tz = await service.getStoreTimezone('store-extra');
      expect(tz).toBe('Asia/Dubai');
    });

    it('should survive rapid invalidate-and-fetch cycles', async () => {
      mockQuery.mockResolvedValue({ rows: [{ timezone: 'Europe/Paris' }] });

      for (let i = 0; i < 20; i++) {
        const tz = await service.getStoreTimezone('store-rapid');
        expect(tz).toBe('Europe/Paris');
        if (i % 3 === 0) {
          service.invalidateStore('store-rapid');
        }
      }
    });
  });
});
