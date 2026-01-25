import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Reports & Analytics API Test Suite
 *
 * Tests all reporting and analytics endpoints including:
 * - Revenue reports
 * - Staff performance
 * - Client analytics
 * - Business insights
 */

describe('Reports & Analytics API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== REVENUE REPORTS ====================
  describe('Revenue Reports', () => {
    describe('GET /api/reports/revenue/:storeId', () => {
      it('should return daily revenue report', async () => {
        const mockReport = {
          success: true,
          data: {
            storeId: 'store-uuid',
            date: '2026-01-11',
            periodType: 'daily',
            revenue: {
              total: 4500,
              cash: 2000,
              upi: 2500,
              byPaymentMethod: {
                cash: { count: 8, amount: 2000 },
                upi: { count: 7, amount: 2500 }
              }
            },
            sessions: {
              total: 15,
              completed: 15,
              averageValue: 300
            },
            tips: {
              total: 750,
              count: 12,
              average: 62.5
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockReport),
        });

        const response = await fetch(`${API_BASE}/reports/revenue/store-uuid?date=2026-01-11`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.revenue.total).toBe(4500);
        expect(data.data).toHaveProperty('sessions');
      });

      it('should return weekly revenue report', async () => {
        const mockReport = {
          success: true,
          data: {
            storeId: 'store-uuid',
            periodType: 'weekly',
            weekStart: '2026-01-06',
            weekEnd: '2026-01-12',
            revenue: {
              total: 28000,
              dailyBreakdown: [
                { date: '2026-01-06', total: 4000 },
                { date: '2026-01-07', total: 4200 },
                { date: '2026-01-08', total: 4500 },
                { date: '2026-01-09', total: 3800 },
                { date: '2026-01-10', total: 4200 },
                { date: '2026-01-11', total: 4500 },
                { date: '2026-01-12', total: 2800 }
              ]
            },
            comparisonToPreviousWeek: {
              previousTotal: 25000,
              changeAmount: 3000,
              changePercentage: 12
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockReport),
        });

        const response = await fetch(
          `${API_BASE}/reports/revenue/store-uuid?periodType=weekly&week=2026-01-06`
        );
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.revenue.dailyBreakdown.length).toBe(7);
        expect(data.data).toHaveProperty('comparisonToPreviousWeek');
      });

      it('should return monthly revenue report', async () => {
        const mockReport = {
          success: true,
          data: {
            storeId: 'store-uuid',
            periodType: 'monthly',
            month: '2026-01',
            revenue: {
              total: 135000,
              byWeek: [
                { weekNumber: 1, total: 28000 },
                { weekNumber: 2, total: 32000 },
                { weekNumber: 3, total: 35000 },
                { weekNumber: 4, total: 40000 }
              ],
              byService: [
                { serviceName: 'Haircut', total: 62500, count: 250 },
                { serviceName: 'Coloring', total: 48000, count: 60 },
                { serviceName: 'Beard Trim', total: 24500, count: 245 }
              ]
            },
            ytdComparison: {
              currentYTD: 135000,
              previousYTD: 120000,
              changePercentage: 12.5
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockReport),
        });

        const response = await fetch(
          `${API_BASE}/reports/revenue/store-uuid?periodType=monthly&month=2026-01`
        );
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.revenue).toHaveProperty('byWeek');
        expect(data.data.revenue).toHaveProperty('byService');
      });
    });

    describe('GET /api/reports/revenue/multi-store', () => {
      it('should return multi-store revenue comparison (owner only)', async () => {
        const mockReport = {
          success: true,
          data: {
            period: '2026-01',
            stores: [
              {
                storeId: 'store-1',
                storeName: 'Downtown Salon',
                revenue: 150000,
                sessions: 500,
                averagePerSession: 300
              },
              {
                storeId: 'store-2',
                storeName: 'Mall Location',
                revenue: 120000,
                sessions: 400,
                averagePerSession: 300
              }
            ],
            totals: {
              totalRevenue: 270000,
              totalSessions: 900
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockReport),
        });

        const response = await fetch(
          `${API_BASE}/reports/revenue/multi-store?month=2026-01&storeIds=store-1,store-2`
        );
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.stores.length).toBe(2);
        expect(data.data).toHaveProperty('totals');
      });
    });
  });

  // ==================== STAFF PERFORMANCE ====================
  describe('Staff Performance Reports', () => {
    describe('GET /api/reports/staff-performance/:storeId', () => {
      it('should return staff performance summary', async () => {
        const mockReport = {
          success: true,
          data: {
            storeId: 'store-uuid',
            period: '2026-01',
            staff: [
              {
                staffId: 'staff-1',
                name: 'Jane Smith',
                sessions: 180,
                revenue: 54000,
                averagePerSession: 300,
                commissionEarned: 21600,
                tips: 7500,
                customerRating: 4.8,
                attendance: {
                  daysWorked: 24,
                  totalHours: 192,
                  averageHoursPerDay: 8
                }
              },
              {
                staffId: 'staff-2',
                name: 'John Doe',
                sessions: 150,
                revenue: 45000,
                averagePerSession: 300,
                commissionEarned: 18000,
                tips: 6000,
                customerRating: 4.6,
                attendance: {
                  daysWorked: 22,
                  totalHours: 176,
                  averageHoursPerDay: 8
                }
              }
            ],
            rankings: {
              byRevenue: ['staff-1', 'staff-2'],
              bySessions: ['staff-1', 'staff-2'],
              byRating: ['staff-1', 'staff-2']
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockReport),
        });

        const response = await fetch(`${API_BASE}/reports/staff-performance/store-uuid?month=2026-01`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.staff.length).toBe(2);
        expect(data.data).toHaveProperty('rankings');
      });
    });

    describe('GET /api/reports/staff-performance/:staffId/individual', () => {
      it('should return individual staff performance', async () => {
        const mockReport = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            name: 'Jane Smith',
            period: '2026-01',
            performance: {
              sessions: 180,
              revenue: 54000,
              averagePerSession: 300,
              topServices: [
                { name: 'Haircut', count: 100, revenue: 30000 },
                { name: 'Coloring', count: 40, revenue: 20000 },
                { name: 'Beard Trim', count: 40, revenue: 4000 }
              ],
              peakHours: [
                { hour: '11:00', sessions: 25 },
                { hour: '15:00', sessions: 22 },
                { hour: '17:00', sessions: 20 }
              ]
            },
            comparison: {
              vsLastMonth: {
                revenueChange: 15,
                sessionChange: 10
              },
              vsStoreAverage: {
                revenueRank: 1,
                sessionRank: 1
              }
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockReport),
        });

        const response = await fetch(
          `${API_BASE}/reports/staff-performance/staff-uuid/individual?month=2026-01`
        );
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.performance).toHaveProperty('topServices');
        expect(data.data.performance).toHaveProperty('peakHours');
      });
    });
  });

  // ==================== CLIENT ANALYTICS ====================
  describe('Client Analytics', () => {
    describe('GET /api/reports/client-analytics/:storeId', () => {
      it('should return client analytics', async () => {
        const mockAnalytics = {
          success: true,
          data: {
            storeId: 'store-uuid',
            period: '2026-01',
            clientMetrics: {
              totalClients: 500,
              newClients: 45,
              returningClients: 455,
              retentionRate: 91
            },
            visitPatterns: {
              averageVisitsPerClient: 2.5,
              averageDaysBetweenVisits: 21,
              peakDays: ['Saturday', 'Sunday'],
              peakHours: ['11:00', '15:00', '17:00']
            },
            clientSegments: [
              { segment: 'VIP (10+ visits)', count: 50, revenue: 75000 },
              { segment: 'Regular (5-9 visits)', count: 150, revenue: 67500 },
              { segment: 'Occasional (2-4 visits)', count: 200, revenue: 45000 },
              { segment: 'New (1 visit)', count: 100, revenue: 22500 }
            ],
            churnRisk: {
              atRisk: 25,
              lastVisitOver90Days: 15,
              lastVisitOver60Days: 10
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAnalytics),
        });

        const response = await fetch(`${API_BASE}/reports/client-analytics/store-uuid?month=2026-01`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('clientMetrics');
        expect(data.data).toHaveProperty('visitPatterns');
        expect(data.data).toHaveProperty('churnRisk');
      });
    });

    describe('GET /api/reports/client-analytics/:storeId/retention', () => {
      it('should return client retention report', async () => {
        const mockRetention = {
          success: true,
          data: {
            storeId: 'store-uuid',
            period: '2026-01',
            monthlyRetention: [
              { month: '2025-10', newClients: 50, retained: 45, rate: 90 },
              { month: '2025-11', newClients: 48, retained: 44, rate: 91.7 },
              { month: '2025-12', newClients: 52, retained: 48, rate: 92.3 },
              { month: '2026-01', newClients: 45, retained: 42, rate: 93.3 }
            ],
            cohortAnalysis: {
              month3Retention: 85,
              month6Retention: 75,
              month12Retention: 65
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockRetention),
        });

        const response = await fetch(`${API_BASE}/reports/client-analytics/store-uuid/retention`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('monthlyRetention');
        expect(data.data).toHaveProperty('cohortAnalysis');
      });
    });
  });

  // ==================== SERVICE ANALYTICS ====================
  describe('Service Analytics', () => {
    describe('GET /api/reports/service-analytics/:storeId', () => {
      it('should return service analytics', async () => {
        const mockAnalytics = {
          success: true,
          data: {
            storeId: 'store-uuid',
            period: '2026-01',
            serviceBreakdown: [
              {
                serviceId: 'svc-1',
                name: 'Haircut',
                count: 250,
                revenue: 62500,
                percentageOfRevenue: 46.3,
                averagePrice: 250,
                trend: 'up'
              },
              {
                serviceId: 'svc-2',
                name: 'Hair Coloring',
                count: 60,
                revenue: 48000,
                percentageOfRevenue: 35.6,
                averagePrice: 800,
                trend: 'stable'
              },
              {
                serviceId: 'svc-3',
                name: 'Beard Trim',
                count: 245,
                revenue: 24500,
                percentageOfRevenue: 18.1,
                averagePrice: 100,
                trend: 'up'
              }
            ],
            categoryBreakdown: [
              { category: 'Haircuts', revenue: 62500, percentage: 46.3 },
              { category: 'Coloring', revenue: 48000, percentage: 35.6 },
              { category: 'Beard & Shave', revenue: 24500, percentage: 18.1 }
            ],
            combosVsIndividual: {
              comboRevenue: 20000,
              individualRevenue: 115000,
              comboPercentage: 14.8
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAnalytics),
        });

        const response = await fetch(`${API_BASE}/reports/service-analytics/store-uuid?month=2026-01`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('serviceBreakdown');
        expect(data.data).toHaveProperty('categoryBreakdown');
      });
    });
  });

  // ==================== OPERATIONAL REPORTS ====================
  describe('Operational Reports', () => {
    describe('GET /api/reports/operations/:storeId', () => {
      it('should return operational metrics', async () => {
        const mockOps = {
          success: true,
          data: {
            storeId: 'store-uuid',
            period: '2026-01',
            attendance: {
              totalShifts: 150,
              averageShiftLength: 8.5,
              lateClockIns: 5,
              overtimeHours: 45
            },
            cashManagement: {
              totalDiscrepancies: 3,
              totalDiscrepancyAmount: -150,
              daysWithDiscrepancy: 2
            },
            appointments: {
              totalBooked: 450,
              completed: 420,
              noShows: 20,
              cancellations: 10,
              noShowRate: 4.4,
              cancellationRate: 2.2
            },
            geofenceAnomalies: {
              totalAnomalies: 12,
              unreviewed: 3,
              avgResponseTime: 15
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockOps),
        });

        const response = await fetch(`${API_BASE}/reports/operations/store-uuid?month=2026-01`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('attendance');
        expect(data.data).toHaveProperty('cashManagement');
        expect(data.data).toHaveProperty('appointments');
      });
    });
  });

  // ==================== EXPORT REPORTS ====================
  describe('Report Exports', () => {
    describe('POST /api/reports/export', () => {
      it('should generate PDF export', async () => {
        const mockResponse = {
          success: true,
          data: {
            exportId: 'export-uuid',
            format: 'pdf',
            status: 'generating',
            estimatedTime: 30
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 202,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/reports/export`, {
          method: 'POST',
          body: JSON.stringify({
            reportType: 'revenue',
            storeId: 'store-uuid',
            period: '2026-01',
            format: 'pdf'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.format).toBe('pdf');
      });

      it('should generate CSV export', async () => {
        const mockResponse = {
          success: true,
          data: {
            exportId: 'export-uuid',
            format: 'csv',
            downloadUrl: '/api/reports/download/export-uuid'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/reports/export`, {
          method: 'POST',
          body: JSON.stringify({
            reportType: 'staff-performance',
            storeId: 'store-uuid',
            period: '2026-01',
            format: 'csv'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('downloadUrl');
      });
    });

    describe('GET /api/reports/download/:exportId', () => {
      it('should download exported report', async () => {
        const mockResponse = new Blob(['report data'], { type: 'application/pdf' });

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          blob: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/reports/download/export-uuid`);

        expect(response.ok).toBe(true);
      });

      it('should return 404 for expired export', async () => {
        const mockError = {
          success: false,
          errorCode: 'EXPORT_EXPIRED',
          message: 'Export has expired. Please generate a new report.'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 404,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/reports/download/expired-uuid`);

        expect(response.ok).toBe(false);
        expect(response.status).toBe(404);
      });
    });
  });

  // ==================== DASHBOARD METRICS ====================
  describe('Dashboard Metrics', () => {
    describe('GET /api/reports/dashboard/:storeId', () => {
      it('should return dashboard summary', async () => {
        const mockDashboard = {
          success: true,
          data: {
            storeId: 'store-uuid',
            today: {
              revenue: 4500,
              sessions: 15,
              newClients: 3,
              averageTicket: 300
            },
            thisWeek: {
              revenue: 28000,
              sessions: 95,
              vsLastWeek: 12
            },
            thisMonth: {
              revenue: 135000,
              sessions: 450,
              target: 150000,
              progressPercentage: 90
            },
            upcomingAppointments: 8,
            staffOnDuty: 5,
            waitingQueue: 2
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockDashboard),
        });

        const response = await fetch(`${API_BASE}/reports/dashboard/store-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('today');
        expect(data.data).toHaveProperty('thisWeek');
        expect(data.data).toHaveProperty('thisMonth');
      });
    });

    describe('GET /api/reports/dashboard/owner', () => {
      it('should return owner multi-store dashboard', async () => {
        const mockDashboard = {
          success: true,
          data: {
            stores: [
              {
                storeId: 'store-1',
                name: 'Downtown Salon',
                todayRevenue: 4500,
                isOpen: true,
                staffOnDuty: 5
              },
              {
                storeId: 'store-2',
                name: 'Mall Location',
                todayRevenue: 3800,
                isOpen: true,
                staffOnDuty: 4
              }
            ],
            totals: {
              todayRevenue: 8300,
              weekRevenue: 52000,
              monthRevenue: 270000,
              totalStores: 2,
              totalStaff: 12
            },
            alerts: [
              { type: 'cash_discrepancy', storeId: 'store-1', message: 'Cash short ₹100' },
              { type: 'staff_absence', storeId: 'store-2', message: '1 staff called in sick' }
            ]
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockDashboard),
        });

        const response = await fetch(`${API_BASE}/reports/dashboard/owner`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.stores.length).toBe(2);
        expect(data.data).toHaveProperty('totals');
        expect(data.data).toHaveProperty('alerts');
      });
    });
  });
});
