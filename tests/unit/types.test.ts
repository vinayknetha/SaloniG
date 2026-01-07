import { describe, it, expect } from 'vitest';
import {
  BarberStatus,
  ServiceStatus,
  PaymentMethod,
  SessionType,
  ClientGender,
  ClientCategory,
} from '../../types';

describe('Enums', () => {
  describe('BarberStatus', () => {
    it('should have correct values', () => {
      expect(BarberStatus.IDLE).toBe('IDLE');
      expect(BarberStatus.CLOCKED_IN).toBe('CLOCKED_IN');
      expect(BarberStatus.ON_BREAK).toBe('ON_BREAK');
    });

    it('should have exactly 3 statuses', () => {
      const values = Object.values(BarberStatus);
      expect(values).toHaveLength(3);
    });
  });

  describe('ServiceStatus', () => {
    it('should have correct values', () => {
      expect(ServiceStatus.PENDING).toBe('PENDING');
      expect(ServiceStatus.IN_PROGRESS).toBe('IN_PROGRESS');
      expect(ServiceStatus.COMPLETED).toBe('COMPLETED');
      expect(ServiceStatus.NO_SHOW).toBe('NO_SHOW');
    });

    it('should have exactly 4 statuses', () => {
      const values = Object.values(ServiceStatus);
      expect(values).toHaveLength(4);
    });
  });

  describe('PaymentMethod', () => {
    it('should have correct values', () => {
      expect(PaymentMethod.CASH).toBe('CASH');
      expect(PaymentMethod.ONLINE).toBe('ONLINE');
      expect(PaymentMethod.UPI).toBe('UPI');
      expect(PaymentMethod.NO_SHOW).toBe('NO_SHOW');
    });

    it('should have exactly 4 payment methods', () => {
      const values = Object.values(PaymentMethod);
      expect(values).toHaveLength(4);
    });
  });

  describe('SessionType', () => {
    it('should have correct values', () => {
      expect(SessionType.WALK_IN).toBe('WALK_IN');
      expect(SessionType.ONLINE_BOOKING).toBe('ONLINE_BOOKING');
      expect(SessionType.PHONE_BOOKING).toBe('PHONE_BOOKING');
    });

    it('should have exactly 3 session types', () => {
      const values = Object.values(SessionType);
      expect(values).toHaveLength(3);
    });
  });

  describe('ClientGender', () => {
    it('should have correct values', () => {
      expect(ClientGender.MALE).toBe('MALE');
      expect(ClientGender.FEMALE).toBe('FEMALE');
      expect(ClientGender.OTHER).toBe('OTHER');
    });
  });

  describe('ClientCategory', () => {
    it('should have correct values', () => {
      expect(ClientCategory.ADULT).toBe('ADULT');
      expect(ClientCategory.CHILD).toBe('CHILD');
    });
  });
});

describe('Type Guards and Null Checks', () => {
  describe('UUID Validation', () => {
    const isValidUUID = (str: string | null | undefined): boolean => {
      if (!str) return false;
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      return uuidRegex.test(str);
    };

    it('should return false for null', () => {
      expect(isValidUUID(null)).toBe(false);
    });

    it('should return false for undefined', () => {
      expect(isValidUUID(undefined)).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isValidUUID('')).toBe(false);
    });

    it('should return true for valid UUID', () => {
      expect(isValidUUID('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
      expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    });

    it('should return false for invalid UUID', () => {
      expect(isValidUUID('not-a-uuid')).toBe(false);
      expect(isValidUUID('123')).toBe(false);
      expect(isValidUUID('123e4567-e89b-12d3-a456')).toBe(false);
    });
  });

  describe('Phone Number Validation', () => {
    const isValidPhone = (phone: string | null | undefined): boolean => {
      if (!phone) return false;
      const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
      return /^[6-9]\d{9}$/.test(cleanPhone);
    };

    it('should return false for null', () => {
      expect(isValidPhone(null)).toBe(false);
    });

    it('should return false for undefined', () => {
      expect(isValidPhone(undefined)).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isValidPhone('')).toBe(false);
    });

    it('should return true for valid Indian phone numbers', () => {
      expect(isValidPhone('9847123456')).toBe(true);
      expect(isValidPhone('8847123456')).toBe(true);
      expect(isValidPhone('7847123456')).toBe(true);
      expect(isValidPhone('6847123456')).toBe(true);
    });

    it('should return true for formatted phone numbers', () => {
      expect(isValidPhone('984-712-3456')).toBe(true);
      expect(isValidPhone('984 712 3456')).toBe(true);
      expect(isValidPhone('(984) 712-3456')).toBe(true);
    });

    it('should return false for invalid phone numbers', () => {
      expect(isValidPhone('5847123456')).toBe(false); // Starts with 5
      expect(isValidPhone('123456789')).toBe(false); // Too short
      expect(isValidPhone('98471234567')).toBe(false); // Too long
    });
  });

  describe('Email Validation', () => {
    const isValidEmail = (email: string | null | undefined): boolean => {
      if (!email) return false;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(email.trim());
    };

    it('should return false for null', () => {
      expect(isValidEmail(null)).toBe(false);
    });

    it('should return false for undefined', () => {
      expect(isValidEmail(undefined)).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isValidEmail('')).toBe(false);
    });

    it('should return true for valid emails', () => {
      expect(isValidEmail('test@example.com')).toBe(true);
      expect(isValidEmail('user.name@domain.co.in')).toBe(true);
      expect(isValidEmail('user+tag@gmail.com')).toBe(true);
    });

    it('should return false for invalid emails', () => {
      expect(isValidEmail('notanemail')).toBe(false);
      expect(isValidEmail('@nodomain.com')).toBe(false);
      expect(isValidEmail('no@tld')).toBe(false);
      expect(isValidEmail('spaces in@email.com')).toBe(false);
    });
  });

  describe('Price Validation', () => {
    const isValidPrice = (price: number | null | undefined): boolean => {
      if (price === null || price === undefined) return false;
      if (typeof price !== 'number') return false;
      if (isNaN(price)) return false;
      return price >= 0;
    };

    it('should return false for null', () => {
      expect(isValidPrice(null)).toBe(false);
    });

    it('should return false for undefined', () => {
      expect(isValidPrice(undefined)).toBe(false);
    });

    it('should return false for NaN', () => {
      expect(isValidPrice(NaN)).toBe(false);
    });

    it('should return true for valid prices', () => {
      expect(isValidPrice(0)).toBe(true);
      expect(isValidPrice(100)).toBe(true);
      expect(isValidPrice(99.99)).toBe(true);
    });

    it('should return false for negative prices', () => {
      expect(isValidPrice(-1)).toBe(false);
      expect(isValidPrice(-100)).toBe(false);
    });
  });
});
