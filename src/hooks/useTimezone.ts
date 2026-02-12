import { useCallback, useMemo } from 'react';
import { useData } from '../contexts';
import { formatTime, formatDate, formatDateTime, DEFAULT_TIMEZONE } from '../../utils/date';

/**
 * useTimezone — provides timezone-aware formatting tied to a specific store.
 *
 * Usage:
 *   const { tz, fmtTime, fmtDate, fmtDateTime } = useTimezone(storeId);
 *   <span>{fmtTime(someUtcTimestamp)}</span>
 *
 * If no storeId is provided, falls back to the first store in context or DEFAULT_TIMEZONE.
 */
export function useTimezone(storeId?: string) {
  const { stores } = useData();

  // Resolve timezone from store config
  const tz = useMemo(() => {
    if (storeId) {
      const store = stores.find(s => s.id === storeId || s.storeId === storeId);
      if (store?.timezone) {
        return store.timezone;
      }
    }
    // Fallback: first store's timezone, or default
    if (stores.length > 0 && stores[0].timezone) {
      return stores[0].timezone;
    }
    return DEFAULT_TIMEZONE;
  }, [storeId, stores]);

  const fmtTime = useCallback((date: number | Date, options?: { seconds?: boolean }) => {
    return formatTime(date, tz, options);
  }, [tz]);

  const fmtDate = useCallback((date: number | Date) => {
    return formatDate(date, tz);
  }, [tz]);

  const fmtDateTime = useCallback((date: number | Date) => {
    return formatDateTime(date, tz);
  }, [tz]);

  /**
   * Get a toLocaleTimeString options object { timeZone, hour, minute, hour12 }
   * Useful for inline formatting where you can't use the helper functions.
   */
  const timeFormatOptions = useMemo((): Intl.DateTimeFormatOptions => ({
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }), [tz]);

  const dateFormatOptions = useMemo((): Intl.DateTimeFormatOptions => ({
    timeZone: tz,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }), [tz]);

  return {
    /** The resolved IANA timezone string (e.g., 'Asia/Kolkata') */
    tz,
    /** Format UTC date as time string in store timezone */
    fmtTime,
    /** Format UTC date as date string in store timezone */
    fmtDate,
    /** Format UTC date as date+time string in store timezone */
    fmtDateTime,
    /** Intl options for inline time formatting */
    timeFormatOptions,
    /** Intl options for inline date formatting */
    dateFormatOptions,
  };
}
