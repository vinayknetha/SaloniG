import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  aggregateRevenueByPeriod,
  calculateServicePopularity,
  calculateStaffMetrics,
  calculatePeakHours,
  calculateKPIs,
  comparePeriods,
  getDateRange,
  getPreviousPeriodRange,
  chartColors,
  colorPalette,
  ServiceHistory
} from '../../utils/analytics';

// Mock history data
const mockHistory: ServiceHistory[] = [
  {
    id: '1',
    clientId: 'c1',
    client: { id: 'c1', name: 'John', phone: '9876543210', email: 'john@test.com' },
    services: [
      { id: 's1', name: 'Haircut', price: 300, estimatedDuration: 30, status: 'completed' as const },
      { id: 's2', name: 'Beard Trim', price: 100, estimatedDuration: 15, status: 'completed' as const }
    ],
    startTime: new Date('2026-01-05T10:00:00').getTime(),
    endTime: new Date('2026-01-05T10:45:00').getTime(),
    totalAmount: 400,
    tipAmount: 50,
    type: 'walk-in' as any,
    employeeId: 'emp1',
    employeeName: 'Staff 1',
    storeId: 'store1'
  },
  {
    id: '2',
    clientId: 'c2',
    client: { id: 'c2', name: 'Jane', phone: '9876543211', email: 'jane@test.com' },
    services: [
      { id: 's1', name: 'Haircut', price: 300, estimatedDuration: 30, status: 'completed' as const }
    ],
    startTime: new Date('2026-01-05T14:00:00').getTime(),
    endTime: new Date('2026-01-05T14:30:00').getTime(),
    totalAmount: 300,
    tipAmount: 30,
    type: 'walk-in' as any,
    employeeId: 'emp2',
    employeeName: 'Staff 2',
    storeId: 'store1'
  },
  {
    id: '3',
    clientId: 'c1',
    client: { id: 'c1', name: 'John', phone: '9876543210', email: 'john@test.com' },
    services: [
      { id: 's3', name: 'Hair Color', price: 1000, estimatedDuration: 90, status: 'completed' as const }
    ],
    startTime: new Date('2026-01-06T11:00:00').getTime(),
    endTime: new Date('2026-01-06T12:30:00').getTime(),
    totalAmount: 1000,
    tipAmount: 100,
    type: 'walk-in' as any,
    employeeId: 'emp1',
    employeeName: 'Staff 1',
    storeId: 'store1'
  }
];

const mockStaff = [
  { id: 'emp1', name: 'Staff 1', role: 'Barber', roles: ['Barber'] },
  { id: 'emp2', name: 'Staff 2', role: 'Barber', roles: ['Barber'] }
];

describe('Analytics Utilities', () => {
  describe('chartColors', () => {
    it('should have primary color defined', () => {
      expect(chartColors.primary).toBeDefined();
      expect(chartColors.primary).toMatch(/^rgb/);
    });

    it('should have all color variants', () => {
      expect(chartColors.primaryLight).toBeDefined();
      expect(chartColors.success).toBeDefined();
      expect(chartColors.warning).toBeDefined();
      expect(chartColors.danger).toBeDefined();
    });
  });

  describe('colorPalette', () => {
    it('should have at least 10 colors', () => {
      expect(colorPalette.length).toBeGreaterThanOrEqual(10);
    });

    it('should have valid RGB colors', () => {
      colorPalette.forEach(color => {
        expect(color).toMatch(/^rgb\(\d+,\s*\d+,\s*\d+\)$/);
      });
    });
  });

  describe('aggregateRevenueByPeriod', () => {
    it('should aggregate revenue by day', () => {
      const result = aggregateRevenueByPeriod(mockHistory, 'day');

      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toHaveProperty('date');
      expect(result[0]).toHaveProperty('revenue');
      expect(result[0]).toHaveProperty('tips');
      expect(result[0]).toHaveProperty('sessions');
    });

    it('should calculate correct totals', () => {
      const result = aggregateRevenueByPeriod(mockHistory, 'day');
      const totalRevenue = result.reduce((sum, r) => sum + r.revenue, 0);

      expect(totalRevenue).toBe(1700); // 400 + 300 + 1000
    });

    it('should filter by date range', () => {
      const dateRange = {
        from: new Date('2026-01-05T00:00:00'),
        to: new Date('2026-01-05T23:59:59')
      };
      const result = aggregateRevenueByPeriod(mockHistory, 'day', dateRange);

      expect(result.length).toBe(1);
      expect(result[0].revenue).toBe(700); // 400 + 300
    });

    it('should return empty array for empty history', () => {
      const result = aggregateRevenueByPeriod([], 'day');
      expect(result).toEqual([]);
    });
  });

  describe('calculateServicePopularity', () => {
    it('should calculate service popularity', () => {
      const result = calculateServicePopularity(mockHistory);

      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toHaveProperty('serviceName');
      expect(result[0]).toHaveProperty('count');
      expect(result[0]).toHaveProperty('revenue');
      expect(result[0]).toHaveProperty('percentage');
    });

    it('should sort by count descending', () => {
      const result = calculateServicePopularity(mockHistory);

      // Haircut appears twice, should be first
      expect(result[0].serviceName).toBe('Haircut');
      expect(result[0].count).toBe(2);
    });

    it('should limit results', () => {
      const result = calculateServicePopularity(mockHistory, 2);
      expect(result.length).toBeLessThanOrEqual(2);
    });

    it('should calculate correct percentages', () => {
      const result = calculateServicePopularity(mockHistory);
      const totalPercentage = result.reduce((sum, r) => sum + r.percentage, 0);

      // Should sum to approximately 100
      expect(totalPercentage).toBeCloseTo(100, 0);
    });
  });

  describe('calculateStaffMetrics', () => {
    it('should calculate staff metrics', () => {
      const result = calculateStaffMetrics(mockHistory, mockStaff as any);

      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toHaveProperty('staffId');
      expect(result[0]).toHaveProperty('staffName');
      expect(result[0]).toHaveProperty('sessions');
      expect(result[0]).toHaveProperty('revenue');
      expect(result[0]).toHaveProperty('tips');
      expect(result[0]).toHaveProperty('avgTicket');
    });

    it('should sort by revenue descending', () => {
      const result = calculateStaffMetrics(mockHistory, mockStaff as any);

      // Staff 1 has more revenue (400 + 1000 = 1400)
      expect(result[0].staffName).toBe('Staff 1');
    });

    it('should calculate average ticket correctly', () => {
      const result = calculateStaffMetrics(mockHistory, mockStaff as any);
      const staff1 = result.find(s => s.staffId === 'emp1');

      // emp1: 2 sessions, 1400 revenue -> avg ticket 700
      expect(staff1?.avgTicket).toBe(700);
    });
  });

  describe('calculatePeakHours', () => {
    it('should return 168 data points (7 days x 24 hours)', () => {
      const result = calculatePeakHours(mockHistory);
      expect(result.length).toBe(168);
    });

    it('should have intensity normalized to 0-1', () => {
      const result = calculatePeakHours(mockHistory);

      result.forEach(point => {
        expect(point.intensity).toBeGreaterThanOrEqual(0);
        expect(point.intensity).toBeLessThanOrEqual(1);
      });
    });

    it('should track sessions at correct hour', () => {
      const result = calculatePeakHours(mockHistory);

      // Session at 10:00 on Monday (day 1)
      const monday10am = result.find(p => p.dayOfWeek === 1 && p.hour === 10);
      expect(monday10am?.count).toBeGreaterThan(0);
    });
  });

  describe('calculateKPIs', () => {
    it('should calculate all KPI metrics', () => {
      const result = calculateKPIs(mockHistory);

      expect(result).toHaveProperty('totalRevenue');
      expect(result).toHaveProperty('totalSessions');
      expect(result).toHaveProperty('totalTips');
      expect(result).toHaveProperty('avgTicket');
      expect(result).toHaveProperty('newCustomers');
      expect(result).toHaveProperty('returningCustomers');
      expect(result).toHaveProperty('retentionRate');
    });

    it('should calculate correct totals', () => {
      const result = calculateKPIs(mockHistory);

      expect(result.totalRevenue).toBe(1700);
      expect(result.totalSessions).toBe(3);
      expect(result.totalTips).toBe(180);
    });

    it('should calculate average ticket correctly', () => {
      const result = calculateKPIs(mockHistory);

      // 1700 revenue / 3 sessions = 566.67
      expect(result.avgTicket).toBeCloseTo(566.67, 0);
    });

    it('should filter by date range', () => {
      const dateRange = {
        from: new Date('2026-01-05T00:00:00'),
        to: new Date('2026-01-05T23:59:59')
      };
      const result = calculateKPIs(mockHistory, dateRange);

      expect(result.totalSessions).toBe(2);
      expect(result.totalRevenue).toBe(700);
    });
  });

  describe('comparePeriods', () => {
    it('should compare two periods', () => {
      const current = { totalRevenue: 1000, totalSessions: 10, totalTips: 100, avgTicket: 100, newCustomers: 5, returningCustomers: 5, retentionRate: 50 };
      const previous = { totalRevenue: 800, totalSessions: 8, totalTips: 80, avgTicket: 100, newCustomers: 4, returningCustomers: 4, retentionRate: 50 };

      const result = comparePeriods(current, previous);

      expect(result.totalRevenue).toHaveProperty('value', 1000);
      expect(result.totalRevenue).toHaveProperty('change', 200);
      expect(result.totalRevenue).toHaveProperty('changePercent', 25);
    });

    it('should handle zero previous values', () => {
      const current = { totalRevenue: 1000, totalSessions: 10, totalTips: 100, avgTicket: 100, newCustomers: 5, returningCustomers: 5, retentionRate: 50 };
      const previous = { totalRevenue: 0, totalSessions: 0, totalTips: 0, avgTicket: 0, newCustomers: 0, returningCustomers: 0, retentionRate: 0 };

      const result = comparePeriods(current, previous);

      expect(result.totalRevenue.changePercent).toBe(0);
    });
  });

  describe('getDateRange', () => {
    it('should return today range', () => {
      const result = getDateRange('today');

      expect(result.from).toBeDefined();
      expect(result.to).toBeDefined();
      expect(result.to.getTime()).toBeGreaterThan(result.from.getTime());
    });

    it('should return week range', () => {
      const result = getDateRange('week');
      const diff = result.to.getTime() - result.from.getTime();

      // Should be approximately 6-7 days
      expect(diff).toBeGreaterThanOrEqual(6 * 24 * 60 * 60 * 1000);
    });

    it('should return month range', () => {
      const result = getDateRange('month');

      // From date should be 1st of month
      expect(result.from.getDate()).toBe(1);
    });
  });

  describe('getPreviousPeriodRange', () => {
    it('should return previous period of same duration', () => {
      const current = getDateRange('week');
      const previous = getPreviousPeriodRange('week');

      const currentDuration = current.to.getTime() - current.from.getTime();
      const previousDuration = previous.to.getTime() - previous.from.getTime();

      // Durations should be approximately equal
      expect(Math.abs(currentDuration - previousDuration)).toBeLessThan(24 * 60 * 60 * 1000);
    });

    it('should end before current period starts', () => {
      const current = getDateRange('month');
      const previous = getPreviousPeriodRange('month');

      expect(previous.to.getTime()).toBeLessThan(current.from.getTime());
    });
  });
});
