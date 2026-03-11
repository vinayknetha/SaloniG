import { Pool } from 'pg';

/**
 * TimezoneService — centralized timezone handling for multi-region support.
 *
 * ⚠️  CRITICAL: DO NOT MODIFY THIS FILE WITHOUT EXTREME CAUTION.
 * Timezone logic is deeply coupled with store operations, clock records, cron jobs,
 * and date comparisons across the entire app. Even small changes here (e.g. switching
 * between UTC/local dates, changing CURRENT_DATE usage) can silently break store
 * open/close flows, cause data mismatches, or auto-close stores incorrectly.
 * If you must change this, test against IST (UTC+5:30) edge cases thoroughly.
 *
 * Rules:
 *  1. All timestamps stored in DB are UTC (TIMESTAMP WITHOUT TIME ZONE = UTC).
 *  2. "Business date" (today) is derived from the store's configured timezone.
 *  3. Display formatting is done on the frontend using the store's timezone.
 *  4. The store's timezone is the single source of truth (stores.timezone column).
 *
 * Usage in endpoints:
 *   const tz = await timezoneService.getStoreTimezone(storeId);
 *   const today = await timezoneService.getBusinessDate(storeId);
 *   const now = new Date(); // always UTC
 */

const DEFAULT_TIMEZONE = 'Asia/Kolkata';

// In-memory cache: storeId → { timezone, expiresAt }
interface CacheEntry {
  timezone: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export class TimezoneService {
  private pool: Pool;
  private cache: Map<string, CacheEntry> = new Map();

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Get the timezone string for a store (e.g., 'Asia/Kolkata', 'America/New_York').
   * Results are cached for 5 minutes.
   */
  async getStoreTimezone(storeId: string): Promise<string> {
    // Check cache first
    const cached = this.cache.get(storeId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.timezone;
    }

    try {
      const result = await this.pool.query(
        'SELECT timezone FROM stores WHERE store_id = $1',
        [storeId]
      );
      const tz = result.rows[0]?.timezone || DEFAULT_TIMEZONE;

      // Cache it
      this.cache.set(storeId, {
        timezone: tz,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      return tz;
    } catch (error) {
      console.error('TimezoneService.getStoreTimezone error:', error);
      return DEFAULT_TIMEZONE;
    }
  }

  /**
   * Get the timezone string for a business (from its first store, or default).
   * Useful when storeId isn't available but businessId is.
   */
  async getBusinessTimezone(businessId: string): Promise<string> {
    try {
      const result = await this.pool.query(
        'SELECT timezone FROM stores WHERE business_id = $1 LIMIT 1',
        [businessId]
      );
      return result.rows[0]?.timezone || DEFAULT_TIMEZONE;
    } catch (error) {
      console.error('TimezoneService.getBusinessTimezone error:', error);
      return DEFAULT_TIMEZONE;
    }
  }

  /**
   * Get the current "business date" (today) in the store's timezone.
   * Returns YYYY-MM-DD string.
   *
   * Example: At 2026-02-11T02:30:00Z (UTC), in IST (UTC+5:30) it's 2026-02-11 08:00 AM.
   *          In EST (UTC-5) it would still be 2026-02-10 (previous day).
   */
  async getBusinessDate(storeId: string): Promise<string> {
    const tz = await this.getStoreTimezone(storeId);
    return this.getBusinessDateForTimezone(tz);
  }

  /**
   * Get the current "business date" using a known timezone string.
   * Avoids extra DB lookup when you already have the timezone.
   */
  async getBusinessDateForTimezone(timezone: string): Promise<string> {
    const result = await this.pool.query(
      `SELECT (CURRENT_TIMESTAMP AT TIME ZONE $1)::date::text as today`,
      [timezone]
    );
    return result.rows[0].today;
  }

  /**
   * Get both the business date and UTC now in a single DB roundtrip.
   * This is the most common pattern — used in clock-in, store open/close, etc.
   */
  async getBusinessDateAndNow(storeId: string): Promise<{ today: string; now: Date; timezone: string }> {
    const tz = await this.getStoreTimezone(storeId);
    const result = await this.pool.query(
      `SELECT (CURRENT_TIMESTAMP AT TIME ZONE $1)::date::text as today, NOW() as now_utc`,
      [tz]
    );
    return {
      today: result.rows[0].today,
      now: result.rows[0].now_utc,
      timezone: tz,
    };
  }

  /**
   * Get UTC now from the database (single source of truth for time).
   */
  async getNowUTC(): Promise<Date> {
    const result = await this.pool.query('SELECT NOW() as now_utc');
    return result.rows[0].now_utc;
  }

  /**
   * Invalidate cache for a specific store (e.g., after timezone setting change).
   */
  invalidateStore(storeId: string): void {
    this.cache.delete(storeId);
  }

  /**
   * Clear entire cache (useful for testing or admin operations).
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get the default timezone constant.
   */
  static getDefaultTimezone(): string {
    return DEFAULT_TIMEZONE;
  }
}
