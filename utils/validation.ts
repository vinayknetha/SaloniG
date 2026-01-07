/**
 * Validation Utilities
 * Centralized validation functions with proper null checks
 */

// ============================================
// Type Guards
// ============================================

/**
 * Check if value is not null or undefined
 */
export const isDefined = <T>(value: T | null | undefined): value is T => {
  return value !== null && value !== undefined;
};

/**
 * Check if value is a non-empty string
 */
export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

/**
 * Check if value is a valid number (not NaN, not Infinity)
 */
export const isValidNumber = (value: unknown): value is number => {
  return typeof value === 'number' && !isNaN(value) && isFinite(value);
};

// ============================================
// String Validations
// ============================================

/**
 * Validate UUID format
 */
export const isValidUUID = (str: string | null | undefined): boolean => {
  if (!str) return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

/**
 * Validate Indian phone number (10 digits starting with 6-9)
 */
export const isValidPhone = (phone: string | null | undefined): boolean => {
  if (!phone) return false;
  const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
  return /^[6-9]\d{9}$/.test(cleanPhone);
};

/**
 * Clean and format phone number
 */
export const cleanPhoneNumber = (phone: string | null | undefined): string => {
  if (!phone) return '';
  return phone.replace(/[\s\-\(\)]/g, '');
};

/**
 * Validate email format
 */
export const isValidEmail = (email: string | null | undefined): boolean => {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

/**
 * Validate name (letters, spaces, hyphens, apostrophes only, min 2 chars)
 */
export const isValidName = (name: string | null | undefined): boolean => {
  if (!name) return false;
  const trimmed = name.trim();
  if (trimmed.length < 2) return false;
  return /^[A-Za-z\s\-']+$/.test(trimmed);
};

// ============================================
// Date/Time Validations
// ============================================

/**
 * Validate date string in YYYY-MM-DD format
 */
export const isValidDate = (dateStr: string | null | undefined): boolean => {
  if (!dateStr) return false;
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dateStr)) return false;
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
};

/**
 * Validate time string in HH:MM or HH:MM:SS format
 */
export const isValidTime = (timeStr: string | null | undefined): boolean => {
  if (!timeStr) return false;
  const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
  return timeRegex.test(timeStr);
};

/**
 * Check if a date is in the past
 */
export const isPastDate = (date: Date | string | null | undefined): boolean => {
  if (!date) return false;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return false;
  return d.getTime() < Date.now();
};

/**
 * Check if a date is today
 */
export const isToday = (date: Date | string | null | undefined): boolean => {
  if (!date) return false;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return false;
  const today = new Date();
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
};

// ============================================
// Financial Validations
// ============================================

/**
 * Validate price (non-negative number)
 */
export const isValidPrice = (price: number | null | undefined): boolean => {
  if (price === null || price === undefined) return false;
  if (typeof price !== 'number') return false;
  if (isNaN(price)) return false;
  return price >= 0;
};

/**
 * Validate positive amount (greater than zero)
 */
export const isPositiveAmount = (amount: number | null | undefined): boolean => {
  if (!isValidPrice(amount)) return false;
  return amount! > 0;
};

// ============================================
// Indian Tax/ID Validations
// ============================================

/**
 * Validate GSTIN (Indian GST Number)
 */
export const isValidGSTIN = (gstin: string | null | undefined): boolean => {
  if (!gstin) return false;
  const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  return gstinRegex.test(gstin.toUpperCase());
};

/**
 * Validate PAN (Indian Permanent Account Number)
 */
export const isValidPAN = (pan: string | null | undefined): boolean => {
  if (!pan) return false;
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  return panRegex.test(pan.toUpperCase());
};

/**
 * Validate Aadhaar number (12 digits)
 */
export const isValidAadhaar = (aadhaar: string | null | undefined): boolean => {
  if (!aadhaar) return false;
  const cleanAadhaar = aadhaar.replace(/[\s\-]/g, '');
  return /^\d{12}$/.test(cleanAadhaar);
};

// ============================================
// Safe Accessors (Null Coalescing Helpers)
// ============================================

/**
 * Get string value with fallback
 */
export const safeString = (
  value: string | null | undefined,
  defaultValue: string = ''
): string => {
  return value ?? defaultValue;
};

/**
 * Get number value with fallback
 */
export const safeNumber = (
  value: number | null | undefined,
  defaultValue: number = 0
): number => {
  if (value === null || value === undefined || isNaN(value)) {
    return defaultValue;
  }
  return value;
};

/**
 * Get array value with fallback
 */
export const safeArray = <T>(
  value: T[] | null | undefined,
  defaultValue: T[] = []
): T[] => {
  return Array.isArray(value) ? value : defaultValue;
};

/**
 * Get object value with fallback
 */
export const safeObject = <T extends object>(
  value: T | null | undefined,
  defaultValue: T
): T => {
  return value ?? defaultValue;
};

/**
 * Get boolean value with fallback
 */
export const safeBoolean = (
  value: boolean | null | undefined,
  defaultValue: boolean = false
): boolean => {
  return value ?? defaultValue;
};

// ============================================
// Array/Object Helpers
// ============================================

/**
 * Safely get first element of array
 */
export const safeFirst = <T>(arr: T[] | null | undefined): T | undefined => {
  return Array.isArray(arr) && arr.length > 0 ? arr[0] : undefined;
};

/**
 * Safely get last element of array
 */
export const safeLast = <T>(arr: T[] | null | undefined): T | undefined => {
  return Array.isArray(arr) && arr.length > 0 ? arr[arr.length - 1] : undefined;
};

/**
 * Safely get property from object
 */
export const safeProp = <T, K extends keyof T>(
  obj: T | null | undefined,
  key: K
): T[K] | undefined => {
  return obj?.[key];
};

// ============================================
// Parsing Helpers
// ============================================

/**
 * Safely parse integer with fallback
 */
export const safeParseInt = (
  value: string | null | undefined,
  defaultValue: number = 0
): number => {
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
};

/**
 * Safely parse float with fallback
 */
export const safeParseFloat = (
  value: string | null | undefined,
  defaultValue: number = 0
): number => {
  if (!value) return defaultValue;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
};

/**
 * Safely parse JSON with fallback
 */
export const safeParseJSON = <T>(
  jsonStr: string | null | undefined,
  defaultValue: T
): T => {
  if (!jsonStr) return defaultValue;
  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    return defaultValue;
  }
};

// ============================================
// Formatting Helpers
// ============================================

/**
 * Format price with currency symbol
 */
export const formatPrice = (
  price: number | null | undefined,
  currency: string = '₹'
): string => {
  const amount = safeNumber(price);
  return `${currency}${amount.toFixed(2)}`;
};

/**
 * Truncate string with ellipsis
 */
export const truncate = (
  str: string | null | undefined,
  maxLength: number
): string => {
  if (!str) return '';
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
};

/**
 * Capitalize first letter
 */
export const capitalize = (str: string | null | undefined): string => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};
