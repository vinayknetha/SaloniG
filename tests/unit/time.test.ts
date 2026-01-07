import { describe, it, expect } from 'vitest';
import { formatDuration, calculateTotal } from '../../utils/time';

describe('formatDuration', () => {
  it('should format zero milliseconds as 00:00:00', () => {
    expect(formatDuration(0)).toBe('00:00:00');
  });

  it('should format seconds correctly', () => {
    expect(formatDuration(5000)).toBe('00:00:05');
    expect(formatDuration(45000)).toBe('00:00:45');
  });

  it('should format minutes correctly', () => {
    expect(formatDuration(60000)).toBe('00:01:00');
    expect(formatDuration(300000)).toBe('00:05:00');
    expect(formatDuration(3599000)).toBe('00:59:59');
  });

  it('should format hours correctly', () => {
    expect(formatDuration(3600000)).toBe('01:00:00');
    expect(formatDuration(7200000)).toBe('02:00:00');
    expect(formatDuration(36000000)).toBe('10:00:00');
  });

  it('should format complex durations correctly', () => {
    // 1 hour, 30 minutes, 45 seconds
    const duration = (1 * 60 * 60 + 30 * 60 + 45) * 1000;
    expect(formatDuration(duration)).toBe('01:30:45');
  });

  it('should handle edge cases', () => {
    expect(formatDuration(999)).toBe('00:00:00'); // Less than 1 second
    expect(formatDuration(1000)).toBe('00:00:01'); // Exactly 1 second
  });

  it('should handle large durations', () => {
    // 99 hours, 59 minutes, 59 seconds
    const duration = (99 * 60 * 60 + 59 * 60 + 59) * 1000;
    expect(formatDuration(duration)).toBe('99:59:59');
  });
});

describe('calculateTotal', () => {
  it('should return 0 for empty array', () => {
    expect(calculateTotal([])).toBe(0);
  });

  it('should calculate total for single service', () => {
    const services = [{ price: 150 }];
    expect(calculateTotal(services)).toBe(150);
  });

  it('should calculate total for multiple services', () => {
    const services = [
      { price: 150 },
      { price: 80 },
      { price: 100 },
    ];
    expect(calculateTotal(services)).toBe(330);
  });

  it('should handle services with zero price', () => {
    const services = [
      { price: 150 },
      { price: 0 },
      { price: 100 },
    ];
    expect(calculateTotal(services)).toBe(250);
  });

  it('should handle decimal prices', () => {
    const services = [
      { price: 150.50 },
      { price: 99.99 },
    ];
    expect(calculateTotal(services)).toBeCloseTo(250.49, 2);
  });

  it('should handle negative prices (discounts)', () => {
    const services = [
      { price: 150 },
      { price: -20 }, // discount
    ];
    expect(calculateTotal(services)).toBe(130);
  });
});
