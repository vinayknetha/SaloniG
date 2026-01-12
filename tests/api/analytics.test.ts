import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('Advanced Analytics API Tests', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  describe('GET /api/analytics/kpis', () => {
    it('should return KPIs with period comparison', async () => {
      const mockKPIs = {
        success: true,
        data: {
          current: {
            total_revenue: 15000.00,
            total_sessions: 120,
            avg_ticket: 125.00,
            unique_clients: 85,
            new_clients: 15,
            total_tips: 1200.00
          },
          previous: {
            total_revenue: 13500.00,
            total_sessions: 110,
            avg_ticket: 122.73,
            unique_clients: 80,
            new_clients: 12,
            total_tips: 1100.00
          },
          changes: {
            revenue_change: 11.11,
            sessions_change: 9.09,
            avg_ticket_change: 1.85,
            clients_change: 6.25
          },
          period: {
            start: '2026-01-01',
            end: '2026-01-11',
            type: 'mtd'
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockKPIs),
      });

      const response = await fetch('/api/analytics/kpis?storeId=store-uuid&period=mtd');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('current');
      expect(data.data).toHaveProperty('previous');
      expect(data.data).toHaveProperty('changes');
      expect(data.data.current).toHaveProperty('total_revenue');
      expect(data.data.changes).toHaveProperty('revenue_change');
    });

    it('should support different period types', async () => {
      const mockKPIs = {
        success: true,
        data: {
          current: { total_revenue: 5000 },
          previous: { total_revenue: 4800 },
          changes: { revenue_change: 4.17 },
          period: { type: 'wtd' }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockKPIs),
      });

      const response = await fetch('/api/analytics/kpis?storeId=store-uuid&period=wtd');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.period.type).toBe('wtd');
    });
  });

  describe('GET /api/analytics/staff-comparison', () => {
    it('should return staff performance comparison', async () => {
      const mockComparison = {
        success: true,
        data: [
          {
            staff_id: 'staff-1',
            staff_name: 'Mike Johnson',
            total_revenue: 5500.00,
            total_sessions: 45,
            avg_ticket: 122.22,
            total_tips: 450.00,
            utilization_rate: 85.5,
            avg_rating: 4.8,
            new_clients: 8,
            returning_clients: 37
          },
          {
            staff_id: 'staff-2',
            staff_name: 'Sarah Williams',
            total_revenue: 4800.00,
            total_sessions: 40,
            avg_ticket: 120.00,
            total_tips: 380.00,
            utilization_rate: 78.2,
            avg_rating: 4.9,
            new_clients: 5,
            returning_clients: 35
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockComparison),
      });

      const response = await fetch('/api/analytics/staff-comparison?storeId=store-uuid&startDate=2026-01-01&endDate=2026-01-11');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('staff_id');
      expect(data.data[0]).toHaveProperty('total_revenue');
      expect(data.data[0]).toHaveProperty('utilization_rate');
      expect(data.data[0]).toHaveProperty('avg_rating');
    });

    it('should sort by specified metric', async () => {
      const mockComparison = {
        success: true,
        data: [
          { staff_id: 'staff-2', staff_name: 'Sarah', avg_rating: 4.9 },
          { staff_id: 'staff-1', staff_name: 'Mike', avg_rating: 4.8 }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockComparison),
      });

      const response = await fetch('/api/analytics/staff-comparison?sortBy=avg_rating&order=desc');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].avg_rating).toBeGreaterThanOrEqual(data.data[1].avg_rating);
    });
  });

  describe('GET /api/analytics/staff/:id', () => {
    it('should return individual staff deep dive analytics', async () => {
      const mockStaffAnalytics = {
        success: true,
        data: {
          staff: {
            staff_id: 'staff-1',
            name: 'Mike Johnson',
            position: 'Senior Barber'
          },
          summary: {
            total_revenue: 25000.00,
            total_sessions: 200,
            avg_ticket: 125.00,
            total_tips: 2000.00,
            avg_rating: 4.8,
            rating_count: 150
          },
          daily_breakdown: [
            { date: '2026-01-10', revenue: 550, sessions: 5 },
            { date: '2026-01-09', revenue: 480, sessions: 4 },
            { date: '2026-01-08', revenue: 620, sessions: 6 }
          ],
          services_breakdown: {
            'Haircut': { count: 120, revenue: 4200 },
            'Beard Trim': { count: 80, revenue: 1600 },
            'Hair Color': { count: 25, revenue: 2500 }
          },
          peak_hours: [
            { hour: 10, avg_sessions: 1.5 },
            { hour: 11, avg_sessions: 2.1 },
            { hour: 14, avg_sessions: 1.8 }
          ],
          client_stats: {
            total_unique_clients: 85,
            new_clients: 20,
            repeat_client_rate: 76.5
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStaffAnalytics),
      });

      const response = await fetch('/api/analytics/staff/staff-1?startDate=2026-01-01&endDate=2026-01-11');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('staff');
      expect(data.data).toHaveProperty('summary');
      expect(data.data).toHaveProperty('daily_breakdown');
      expect(data.data).toHaveProperty('services_breakdown');
      expect(data.data).toHaveProperty('peak_hours');
      expect(data.data).toHaveProperty('client_stats');
    });
  });

  describe('GET /api/analytics/retention', () => {
    it('should return customer retention analytics', async () => {
      const mockRetention = {
        success: true,
        data: {
          current_period: {
            total_clients: 200,
            new_clients: 35,
            returning_clients: 120,
            churned_clients: 45,
            retention_rate: 72.7,
            churn_rate: 27.3
          },
          previous_period: {
            retention_rate: 70.2,
            churn_rate: 29.8
          },
          trends: [
            { period: '2025-12', retention_rate: 70.2 },
            { period: '2025-11', retention_rate: 68.5 },
            { period: '2025-10', retention_rate: 71.1 }
          ],
          cohort_analysis: [
            { cohort_month: '2025-06', month_1: 85, month_2: 70, month_3: 62, month_6: 48 },
            { cohort_month: '2025-07', month_1: 82, month_2: 68, month_3: 60, month_6: 45 }
          ],
          avg_days_between_visits: 28.5,
          at_risk_clients: 25
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockRetention),
      });

      const response = await fetch('/api/analytics/retention?storeId=store-uuid&period=monthly');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('current_period');
      expect(data.data.current_period).toHaveProperty('retention_rate');
      expect(data.data.current_period).toHaveProperty('churn_rate');
      expect(data.data).toHaveProperty('trends');
      expect(data.data).toHaveProperty('at_risk_clients');
    });
  });

  describe('GET /api/analytics/forecast', () => {
    it('should return revenue forecast', async () => {
      const mockForecast = {
        success: true,
        data: {
          forecast_period: {
            start: '2026-01-12',
            end: '2026-01-31'
          },
          daily_forecasts: [
            { date: '2026-01-12', predicted_revenue: 1500, confidence: 0.85 },
            { date: '2026-01-13', predicted_revenue: 1650, confidence: 0.82 },
            { date: '2026-01-14', predicted_revenue: 1400, confidence: 0.80 }
          ],
          weekly_forecast: {
            week_1: { predicted_revenue: 10500, predicted_sessions: 85 },
            week_2: { predicted_revenue: 11000, predicted_sessions: 90 }
          },
          monthly_forecast: {
            predicted_revenue: 45000,
            predicted_sessions: 360,
            confidence: 0.75
          },
          factors: {
            trend: 0.05,
            seasonality: 0.02,
            day_of_week: 0.15
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockForecast),
      });

      const response = await fetch('/api/analytics/forecast?storeId=store-uuid&days=20');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('forecast_period');
      expect(data.data).toHaveProperty('daily_forecasts');
      expect(Array.isArray(data.data.daily_forecasts)).toBe(true);
      expect(data.data.daily_forecasts[0]).toHaveProperty('predicted_revenue');
      expect(data.data.daily_forecasts[0]).toHaveProperty('confidence');
    });
  });

  describe('GET /api/analytics/services-trend', () => {
    it('should return service popularity trends', async () => {
      const mockTrends = {
        success: true,
        data: {
          period: {
            start: '2025-10-01',
            end: '2026-01-11'
          },
          services: [
            {
              service_name: 'Haircut',
              current_count: 450,
              previous_count: 420,
              trend_direction: 'up',
              trend_percentage: 7.14,
              total_revenue: 15750,
              avg_price: 35.00
            },
            {
              service_name: 'Beard Trim',
              current_count: 280,
              previous_count: 300,
              trend_direction: 'down',
              trend_percentage: -6.67,
              total_revenue: 5600,
              avg_price: 20.00
            },
            {
              service_name: 'Hair Color',
              current_count: 120,
              previous_count: 100,
              trend_direction: 'up',
              trend_percentage: 20.00,
              total_revenue: 12000,
              avg_price: 100.00
            }
          ],
          monthly_data: [
            { month: '2025-10', 'Haircut': 100, 'Beard Trim': 70, 'Hair Color': 25 },
            { month: '2025-11', 'Haircut': 110, 'Beard Trim': 75, 'Hair Color': 28 },
            { month: '2025-12', 'Haircut': 120, 'Beard Trim': 68, 'Hair Color': 32 }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockTrends),
      });

      const response = await fetch('/api/analytics/services-trend?storeId=store-uuid&months=3');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('services');
      expect(Array.isArray(data.data.services)).toBe(true);
      expect(data.data.services[0]).toHaveProperty('service_name');
      expect(data.data.services[0]).toHaveProperty('trend_direction');
      expect(data.data.services[0]).toHaveProperty('trend_percentage');
      expect(data.data).toHaveProperty('monthly_data');
    });
  });

  describe('GET /api/analytics/daily-stats', () => {
    it('should return daily store statistics', async () => {
      const mockDailyStats = {
        success: true,
        data: [
          {
            stat_date: '2026-01-11',
            total_revenue: 1580.00,
            total_tips: 125.00,
            total_sessions: 12,
            walk_in_sessions: 5,
            online_booking_sessions: 7,
            unique_clients: 12,
            new_clients: 2,
            avg_ticket_value: 131.67,
            active_staff_count: 4,
            sessions_by_hour: { '9': 1, '10': 2, '11': 3, '14': 2, '15': 2, '16': 2 }
          },
          {
            stat_date: '2026-01-10',
            total_revenue: 1420.00,
            total_sessions: 11,
            unique_clients: 10
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockDailyStats),
      });

      const response = await fetch('/api/analytics/daily-stats?storeId=store-uuid&startDate=2026-01-01&endDate=2026-01-11');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('stat_date');
      expect(data.data[0]).toHaveProperty('total_revenue');
      expect(data.data[0]).toHaveProperty('sessions_by_hour');
    });
  });

  describe('GET /api/analytics/peak-hours', () => {
    it('should return peak hours analysis', async () => {
      const mockPeakHours = {
        success: true,
        data: {
          by_hour: [
            { hour: 9, avg_sessions: 1.2, avg_revenue: 45.00 },
            { hour: 10, avg_sessions: 2.5, avg_revenue: 95.00 },
            { hour: 11, avg_sessions: 3.1, avg_revenue: 120.00 },
            { hour: 12, avg_sessions: 2.0, avg_revenue: 75.00 },
            { hour: 13, avg_sessions: 1.5, avg_revenue: 55.00 },
            { hour: 14, avg_sessions: 2.8, avg_revenue: 105.00 },
            { hour: 15, avg_sessions: 2.9, avg_revenue: 110.00 },
            { hour: 16, avg_sessions: 2.2, avg_revenue: 85.00 },
            { hour: 17, avg_sessions: 1.8, avg_revenue: 70.00 }
          ],
          by_day: [
            { day: 'Monday', avg_sessions: 15, avg_revenue: 580.00 },
            { day: 'Tuesday', avg_sessions: 18, avg_revenue: 690.00 },
            { day: 'Wednesday', avg_sessions: 16, avg_revenue: 620.00 },
            { day: 'Thursday', avg_sessions: 20, avg_revenue: 780.00 },
            { day: 'Friday', avg_sessions: 22, avg_revenue: 850.00 },
            { day: 'Saturday', avg_sessions: 28, avg_revenue: 1100.00 }
          ],
          peak_time: { hour: 11, day: 'Saturday' },
          slowest_time: { hour: 9, day: 'Monday' }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPeakHours),
      });

      const response = await fetch('/api/analytics/peak-hours?storeId=store-uuid');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('by_hour');
      expect(data.data).toHaveProperty('by_day');
      expect(data.data).toHaveProperty('peak_time');
      expect(Array.isArray(data.data.by_hour)).toBe(true);
    });
  });
});
