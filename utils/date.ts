/**
 * Date utility functions
 * Extracted from multiple components to eliminate duplication
 */

/**
 * Check if two timestamps/dates represent the same calendar day
 */
export const isSameDay = (d1: number | Date, d2: number | Date): boolean => {
  const date1 = d1 instanceof Date ? d1 : new Date(d1);
  const date2 = d2 instanceof Date ? d2 : new Date(d2);
  return date1.getFullYear() === date2.getFullYear() &&
         date1.getMonth() === date2.getMonth() &&
         date1.getDate() === date2.getDate();
};

/**
 * Check if a date/timestamp is today
 */
export const isToday = (date: number | Date): boolean => {
  return isSameDay(date, new Date());
};

/**
 * Check if a date/timestamp is yesterday
 */
export const isYesterday = (date: number | Date): boolean => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return isSameDay(date, yesterday);
};

/**
 * Navigate date by one day forward or backward
 */
export const navigateDate = (date: Date, direction: 'prev' | 'next'): Date => {
  const newDate = new Date(date);
  newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
  return newDate;
};

/**
 * Format date for display with weekday, day and month
 */
export const formatDateDisplay = (date: Date): string => {
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });
};

/**
 * Format date as YYYY-MM-DD string
 */
export const formatDateISO = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

/**
 * Get start of day (midnight) for a given date
 */
export const startOfDay = (date: Date): Date => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

/**
 * Get end of day (23:59:59.999) for a given date
 */
export const endOfDay = (date: Date): Date => {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
};

/**
 * Get the start of the week (Monday) for a given date
 */
export const startOfWeek = (date: Date): Date => {
  const result = new Date(date);
  const day = result.getDay();
  const diff = result.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
  result.setDate(diff);
  result.setHours(0, 0, 0, 0);
  return result;
};

/**
 * Get the start of the month for a given date
 */
export const startOfMonth = (date: Date): Date => {
  const result = new Date(date);
  result.setDate(1);
  result.setHours(0, 0, 0, 0);
  return result;
};

/**
 * Add days to a date
 */
export const addDays = (date: Date, days: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

/**
 * Add weeks to a date
 */
export const addWeeks = (date: Date, weeks: number): Date => {
  return addDays(date, weeks * 7);
};

/**
 * Add months to a date
 */
export const addMonths = (date: Date, months: number): Date => {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
};

/**
 * Get day name from day index (0 = Sunday, 1 = Monday, etc.)
 */
export const getDayName = (dayIndex: number): string => {
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  return days[dayIndex];
};

/**
 * Get number of days in a month
 */
export const daysInMonth = (date: Date): number => {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
};

/**
 * Check if a year is a leap year
 */
export const isLeapYear = (year: number): boolean => {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
};

/**
 * Get relative date label (Today, Yesterday, or formatted date)
 */
export const getRelativeDateLabel = (date: Date | number): string => {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';

  const d = date instanceof Date ? date : new Date(date);
  return formatDateDisplay(d);
};

/**
 * Default timezone constant — used as fallback when store timezone is not available.
 * Individual stores may have different timezones (e.g., 'America/New_York').
 */
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * @deprecated Use DEFAULT_TIMEZONE or pass timezone from store config.
 * Kept for backward compatibility during migration.
 */
export const IST_TIMEZONE = DEFAULT_TIMEZONE;

/**
 * Format a timestamp as a time string in a given timezone (e.g., "08:30 PM")
 * @param date - UTC timestamp (number or Date)
 * @param timezone - IANA timezone string (e.g., 'Asia/Kolkata', 'America/New_York')
 * @param options - Optional: include seconds
 */
export const formatTime = (date: number | Date, timezone: string = DEFAULT_TIMEZONE, options?: { seconds?: boolean }): string => {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleTimeString('en-IN', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    ...(options?.seconds ? { second: '2-digit' } : {}),
    hour12: true,
  });
};

/**
 * Format a timestamp as a date string in a given timezone (e.g., "10 Feb 2026")
 */
export const formatDate = (date: number | Date, timezone: string = DEFAULT_TIMEZONE): string => {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('en-IN', {
    timeZone: timezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Format a timestamp as a date+time string in a given timezone (e.g., "10 Feb, 08:30 PM")
 */
export const formatDateTime = (date: number | Date, timezone: string = DEFAULT_TIMEZONE): string => {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleString('en-IN', {
    timeZone: timezone,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * @deprecated Use formatTime(date, timezone) instead.
 * Kept for backward compatibility.
 */
export const formatTimeIST = (date: number | Date, options?: { seconds?: boolean }): string => {
  return formatTime(date, DEFAULT_TIMEZONE, options);
};

/**
 * @deprecated Use formatDate(date, timezone) instead.
 * Kept for backward compatibility.
 */
export const formatDateIST = (date: number | Date): string => {
  return formatDate(date, DEFAULT_TIMEZONE);
};

/**
 * @deprecated Use formatDateTime(date, timezone) instead.
 * Kept for backward compatibility.
 */
export const formatDateTimeIST = (date: number | Date): string => {
  return formatDateTime(date, DEFAULT_TIMEZONE);
};
