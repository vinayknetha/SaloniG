import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * Validation utility functions for testing
 * These mirror validation logic used in the application
 */

// UUID Validation
export const isValidUUID = (str: string | null | undefined): boolean => {
  if (!str) return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

// Phone Validation (Indian format)
export const isValidPhone = (phone: string | null | undefined): boolean => {
  if (!phone) return false;
  const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
  return /^[6-9]\d{9}$/.test(cleanPhone);
};

// Email Validation
export const isValidEmail = (email: string | null | undefined): boolean => {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

// Price Validation
export const isValidPrice = (price: number | null | undefined): boolean => {
  if (price === null || price === undefined) return false;
  if (typeof price !== 'number') return false;
  if (isNaN(price)) return false;
  return price >= 0;
};

// Name Validation (letters, spaces, hyphens only)
export const isValidName = (name: string | null | undefined): boolean => {
  if (!name) return false;
  const trimmed = name.trim();
  if (trimmed.length < 2) return false;
  return /^[A-Za-z\s\-']+$/.test(trimmed);
};

// Date Validation (YYYY-MM-DD format)
export const isValidDate = (dateStr: string | null | undefined): boolean => {
  if (!dateStr) return false;
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dateStr)) return false;
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
};

// Time Validation (HH:MM or HH:MM:SS format)
export const isValidTime = (timeStr: string | null | undefined): boolean => {
  if (!timeStr) return false;
  const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
  return timeRegex.test(timeStr);
};

// GSTIN Validation (Indian GST Number)
export const isValidGSTIN = (gstin: string | null | undefined): boolean => {
  if (!gstin) return false;
  const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  return gstinRegex.test(gstin.toUpperCase());
};

// PAN Validation (Indian PAN Number)
export const isValidPAN = (pan: string | null | undefined): boolean => {
  if (!pan) return false;
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  return panRegex.test(pan.toUpperCase());
};

// Safe string accessor
export const safeString = (
  value: string | null | undefined,
  defaultValue: string = ''
): string => {
  return value ?? defaultValue;
};

// Safe number accessor
export const safeNumber = (
  value: number | null | undefined,
  defaultValue: number = 0
): number => {
  if (value === null || value === undefined || isNaN(value)) {
    return defaultValue;
  }
  return value;
};

// Safe array accessor
export const safeArray = <T>(
  value: T[] | null | undefined,
  defaultValue: T[] = []
): T[] => {
  return Array.isArray(value) ? value : defaultValue;
};

// Safe object accessor
export const safeObject = <T extends object>(
  value: T | null | undefined,
  defaultValue: T
): T => {
  return value ?? defaultValue;
};

describe('Validation Utilities', () => {
  describe('isValidUUID', () => {
    it('should validate correct UUIDs', () => {
      expect(isValidUUID('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
      expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
      expect(isValidUUID('DBF75943-4457-4E8D-B211-D4143B1B4893')).toBe(true); // uppercase
    });

    it('should reject invalid UUIDs', () => {
      expect(isValidUUID(null)).toBe(false);
      expect(isValidUUID(undefined)).toBe(false);
      expect(isValidUUID('')).toBe(false);
      expect(isValidUUID('not-a-uuid')).toBe(false);
      expect(isValidUUID('123')).toBe(false);
    });
  });

  describe('isValidPhone', () => {
    it('should validate correct Indian phone numbers', () => {
      expect(isValidPhone('9876543210')).toBe(true);
      expect(isValidPhone('8765432109')).toBe(true);
      expect(isValidPhone('7654321098')).toBe(true);
      expect(isValidPhone('6543210987')).toBe(true);
    });

    it('should validate formatted phone numbers', () => {
      expect(isValidPhone('987-654-3210')).toBe(true);
      expect(isValidPhone('987 654 3210')).toBe(true);
      expect(isValidPhone('(987) 654-3210')).toBe(true);
    });

    it('should reject invalid phone numbers', () => {
      expect(isValidPhone(null)).toBe(false);
      expect(isValidPhone(undefined)).toBe(false);
      expect(isValidPhone('')).toBe(false);
      expect(isValidPhone('5876543210')).toBe(false); // Invalid starting digit
      expect(isValidPhone('12345')).toBe(false); // Too short
      expect(isValidPhone('98765432101')).toBe(false); // Too long
    });
  });

  describe('isValidEmail', () => {
    it('should validate correct emails', () => {
      expect(isValidEmail('test@example.com')).toBe(true);
      expect(isValidEmail('user.name@domain.co.in')).toBe(true);
      expect(isValidEmail('user+tag@gmail.com')).toBe(true);
    });

    it('should reject invalid emails', () => {
      expect(isValidEmail(null)).toBe(false);
      expect(isValidEmail(undefined)).toBe(false);
      expect(isValidEmail('')).toBe(false);
      expect(isValidEmail('notanemail')).toBe(false);
      expect(isValidEmail('@nodomain.com')).toBe(false);
    });
  });

  describe('isValidName', () => {
    it('should validate correct names', () => {
      expect(isValidName('John Doe')).toBe(true);
      expect(isValidName('Mary-Jane')).toBe(true);
      expect(isValidName("O'Connor")).toBe(true);
    });

    it('should reject invalid names', () => {
      expect(isValidName(null)).toBe(false);
      expect(isValidName(undefined)).toBe(false);
      expect(isValidName('')).toBe(false);
      expect(isValidName('A')).toBe(false); // Too short
      expect(isValidName('John123')).toBe(false); // Contains numbers
    });
  });

  describe('isValidDate', () => {
    it('should validate correct dates', () => {
      expect(isValidDate('2026-01-07')).toBe(true);
      expect(isValidDate('2025-12-31')).toBe(true);
    });

    it('should reject invalid dates', () => {
      expect(isValidDate(null)).toBe(false);
      expect(isValidDate(undefined)).toBe(false);
      expect(isValidDate('')).toBe(false);
      expect(isValidDate('07-01-2026')).toBe(false); // Wrong format
      expect(isValidDate('2026/01/07')).toBe(false); // Wrong separator
    });
  });

  describe('isValidTime', () => {
    it('should validate correct times', () => {
      expect(isValidTime('10:30')).toBe(true);
      expect(isValidTime('10:30:00')).toBe(true);
      expect(isValidTime('00:00')).toBe(true);
      expect(isValidTime('23:59:59')).toBe(true);
    });

    it('should reject invalid times', () => {
      expect(isValidTime(null)).toBe(false);
      expect(isValidTime(undefined)).toBe(false);
      expect(isValidTime('')).toBe(false);
      expect(isValidTime('25:00')).toBe(false); // Invalid hour
      expect(isValidTime('10:60')).toBe(false); // Invalid minute
    });
  });

  describe('isValidGSTIN', () => {
    it('should validate correct GSTIN', () => {
      expect(isValidGSTIN('29ABCDE1234F1Z5')).toBe(true);
      expect(isValidGSTIN('27AAPFU0939F1ZV')).toBe(true);
    });

    it('should reject invalid GSTIN', () => {
      expect(isValidGSTIN(null)).toBe(false);
      expect(isValidGSTIN(undefined)).toBe(false);
      expect(isValidGSTIN('')).toBe(false);
      expect(isValidGSTIN('INVALID')).toBe(false);
    });
  });

  describe('isValidPAN', () => {
    it('should validate correct PAN', () => {
      expect(isValidPAN('ABCDE1234F')).toBe(true);
      expect(isValidPAN('ZZZZZ9999Z')).toBe(true);
    });

    it('should reject invalid PAN', () => {
      expect(isValidPAN(null)).toBe(false);
      expect(isValidPAN(undefined)).toBe(false);
      expect(isValidPAN('')).toBe(false);
      expect(isValidPAN('INVALID')).toBe(false);
    });
  });
});

describe('Safe Accessors', () => {
  describe('safeString', () => {
    it('should return value for valid string', () => {
      expect(safeString('hello')).toBe('hello');
    });

    it('should return default for null/undefined', () => {
      expect(safeString(null)).toBe('');
      expect(safeString(undefined)).toBe('');
      expect(safeString(null, 'default')).toBe('default');
    });
  });

  describe('safeNumber', () => {
    it('should return value for valid number', () => {
      expect(safeNumber(42)).toBe(42);
      expect(safeNumber(0)).toBe(0);
      expect(safeNumber(-5)).toBe(-5);
    });

    it('should return default for null/undefined/NaN', () => {
      expect(safeNumber(null)).toBe(0);
      expect(safeNumber(undefined)).toBe(0);
      expect(safeNumber(NaN)).toBe(0);
      expect(safeNumber(null, 100)).toBe(100);
    });
  });

  describe('safeArray', () => {
    it('should return value for valid array', () => {
      expect(safeArray([1, 2, 3])).toEqual([1, 2, 3]);
      expect(safeArray([])).toEqual([]);
    });

    it('should return default for null/undefined', () => {
      expect(safeArray(null)).toEqual([]);
      expect(safeArray(undefined)).toEqual([]);
      expect(safeArray(null, [1])).toEqual([1]);
    });
  });

  describe('safeObject', () => {
    it('should return value for valid object', () => {
      const obj = { a: 1 };
      expect(safeObject(obj, { a: 0 })).toEqual({ a: 1 });
    });

    it('should return default for null/undefined', () => {
      const defaultObj = { default: true };
      expect(safeObject(null, defaultObj)).toEqual(defaultObj);
      expect(safeObject(undefined, defaultObj)).toEqual(defaultObj);
    });
  });
});
