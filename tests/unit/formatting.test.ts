import { describe, it, expect } from 'vitest';
import {
  formatTime,
  formatDateTime,
  formatDateTimeWithLabel,
  maskPhone,
  formatPhone,
  truncateText,
  formatFileSize,
  formatPercentage,
  capitalizeWords,
  toTitleCase,
  formatIndianNumber,
  formatCurrency
} from '../../utils/formatting';

describe('Formatting Utilities', () => {
  describe('formatTime', () => {
    it('should convert 24-hour time to 12-hour format', () => {
      expect(formatTime('09:00')).toBe('9:00 AM');
      expect(formatTime('13:00')).toBe('1:00 PM');
      expect(formatTime('00:00')).toBe('12:00 AM');
      expect(formatTime('12:00')).toBe('12:00 PM');
    });

    it('should handle times with minutes', () => {
      expect(formatTime('09:30')).toBe('9:30 AM');
      expect(formatTime('14:45')).toBe('2:45 PM');
      expect(formatTime('23:59')).toBe('11:59 PM');
    });

    it('should handle edge cases', () => {
      expect(formatTime('00:01')).toBe('12:01 AM');
      expect(formatTime('11:59')).toBe('11:59 AM');
      expect(formatTime('12:01')).toBe('12:01 PM');
    });

    it('should return empty string for empty input', () => {
      expect(formatTime('')).toBe('');
    });
  });

  describe('formatDateTime', () => {
    it('should format date strings', () => {
      const result = formatDateTime('2026-01-09T10:30:00');

      expect(result).toContain('Jan');
      expect(result).toContain('9');
    });

    it('should include time in the format', () => {
      const result = formatDateTime('2026-01-09T10:30:00');
      // Should have time component - either AM or PM
      expect(result).toMatch(/AM|PM/i);
    });

    it('should return empty string for undefined', () => {
      expect(formatDateTime(undefined)).toBe('');
      expect(formatDateTime('')).toBe('');
    });
  });

  describe('formatDateTimeWithLabel', () => {
    it('should return empty string for undefined', () => {
      expect(formatDateTimeWithLabel(undefined)).toBe('');
    });

    it('should format past dates normally', () => {
      const result = formatDateTimeWithLabel('2020-01-09T10:30:00');
      expect(result).toContain('Jan');
    });
  });

  describe('maskPhone', () => {
    it('should mask middle digits', () => {
      expect(maskPhone('9876543210')).toBe('987****10');
    });

    it('should return short phone numbers as is', () => {
      expect(maskPhone('12345')).toBe('12345');
    });

    it('should handle empty string', () => {
      expect(maskPhone('')).toBe('');
    });

    it('should mask longer numbers', () => {
      expect(maskPhone('9876543210123')).toBe('987****23');
    });
  });

  describe('formatPhone', () => {
    it('should format 10-digit phone with country code', () => {
      expect(formatPhone('9876543210')).toBe('+91 98765 43210');
    });

    it('should handle custom country code', () => {
      expect(formatPhone('9876543210', '+1')).toBe('+1 98765 43210');
    });

    it('should return non-10-digit phones as is', () => {
      expect(formatPhone('12345')).toBe('12345');
      expect(formatPhone('12345678901')).toBe('12345678901');
    });
  });

  describe('truncateText', () => {
    it('should truncate long text', () => {
      expect(truncateText('This is a long text', 10)).toBe('This is...');
    });

    it('should not truncate short text', () => {
      expect(truncateText('Short', 10)).toBe('Short');
    });

    it('should handle empty text', () => {
      expect(truncateText('', 10)).toBe('');
    });

    it('should handle exact length text', () => {
      expect(truncateText('1234567890', 10)).toBe('1234567890');
    });
  });

  describe('formatFileSize', () => {
    it('should format bytes', () => {
      expect(formatFileSize(0)).toBe('0 Bytes');
      expect(formatFileSize(500)).toBe('500 Bytes');
    });

    it('should format kilobytes', () => {
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(1536)).toBe('1.5 KB');
    });

    it('should format megabytes', () => {
      expect(formatFileSize(1048576)).toBe('1 MB');
      expect(formatFileSize(1572864)).toBe('1.5 MB');
    });

    it('should format gigabytes', () => {
      expect(formatFileSize(1073741824)).toBe('1 GB');
    });
  });

  describe('formatPercentage', () => {
    it('should format decimal as percentage', () => {
      expect(formatPercentage(0.5)).toBe('50.0%');
      expect(formatPercentage(0)).toBe('0.0%');
      expect(formatPercentage(1)).toBe('100.0%');
    });

    it('should handle decimal values', () => {
      expect(formatPercentage(0.3333)).toBe('33.3%');
      expect(formatPercentage(0.6666)).toBe('66.7%');
    });

    it('should handle values over 1', () => {
      expect(formatPercentage(1.5)).toBe('150.0%');
    });

    it('should handle custom decimal places', () => {
      expect(formatPercentage(0.3333, 2)).toBe('33.33%');
      expect(formatPercentage(0.3333, 0)).toBe('33%');
    });
  });

  describe('capitalizeWords', () => {
    it('should capitalize each word', () => {
      expect(capitalizeWords('hello world')).toBe('Hello World');
      expect(capitalizeWords('HELLO WORLD')).toBe('Hello World');
    });

    it('should handle single word', () => {
      expect(capitalizeWords('hello')).toBe('Hello');
    });

    it('should handle empty string', () => {
      expect(capitalizeWords('')).toBe('');
    });
  });

  describe('toTitleCase', () => {
    it('should convert snake_case to Title Case', () => {
      expect(toTitleCase('hello_world')).toBe('Hello World');
    });

    it('should convert kebab-case to Title Case', () => {
      expect(toTitleCase('hello-world')).toBe('Hello World');
    });

    it('should handle empty string', () => {
      expect(toTitleCase('')).toBe('');
    });
  });

  describe('formatIndianNumber', () => {
    it('should format numbers with Indian grouping', () => {
      expect(formatIndianNumber(1000)).toBe('1,000');
      expect(formatIndianNumber(100000)).toBe('1,00,000');
      expect(formatIndianNumber(10000000)).toBe('1,00,00,000');
    });

    it('should handle small numbers', () => {
      expect(formatIndianNumber(100)).toBe('100');
      expect(formatIndianNumber(0)).toBe('0');
    });

    it('should handle negative numbers', () => {
      expect(formatIndianNumber(-1000)).toBe('-1,000');
    });
  });

  describe('formatCurrency', () => {
    it('should format amount with rupee symbol', () => {
      expect(formatCurrency(1000)).toBe('₹1,000');
      expect(formatCurrency(100000)).toBe('₹1,00,000');
    });

    it('should handle zero', () => {
      expect(formatCurrency(0)).toBe('₹0');
    });

    it('should round decimal amounts', () => {
      expect(formatCurrency(1000.5)).toBe('₹1,001');
      expect(formatCurrency(1000.4)).toBe('₹1,000');
    });

    it('should optionally hide symbol', () => {
      expect(formatCurrency(1000, false)).toBe('1,000');
    });
  });
});
