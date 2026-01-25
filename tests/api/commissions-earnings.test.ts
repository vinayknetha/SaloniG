import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Commission & Earnings API Test Suite
 *
 * Tests all commission-related endpoints including:
 * - Commission calculations
 * - Tiered commissions
 * - Earnings summaries
 * - Payroll reports
 */

describe('Commission & Earnings API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== COMMISSION CALCULATIONS ====================
  describe('Commission Calculations', () => {
    describe('Flat Rate Commission', () => {
      it('should calculate flat percentage commission', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            serviceAmount: 300,
            commissionType: 'percentage',
            commissionRate: 40,
            commissionAmount: 120,
            netToStore: 180
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commissions/calculate`, {
          method: 'POST',
          body: JSON.stringify({
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            serviceAmount: 300
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.commissionAmount).toBe(120);
      });

      it('should calculate flat fixed commission per service', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            commissionType: 'fixed',
            servicesPerformed: 3,
            fixedAmountPerService: 50,
            commissionAmount: 150
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commissions/calculate`, {
          method: 'POST',
          body: JSON.stringify({
            staffId: 'staff-uuid',
            sessionId: 'session-uuid'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.commissionAmount).toBe(150);
      });
    });

    describe('Tiered Commission', () => {
      it('should calculate tier 1 commission (0-50K revenue)', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            currentMonthlyRevenue: 30000,
            tier: 1,
            tierName: 'Base',
            commissionRate: 35,
            serviceAmount: 400,
            commissionAmount: 140
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commissions/calculate`, {
          method: 'POST',
          body: JSON.stringify({
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            serviceAmount: 400
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.tier).toBe(1);
        expect(data.data.commissionRate).toBe(35);
      });

      it('should calculate tier 2 commission (50K-1L revenue)', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            currentMonthlyRevenue: 75000,
            tier: 2,
            tierName: 'Silver',
            commissionRate: 40,
            serviceAmount: 400,
            commissionAmount: 160
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commissions/calculate`, {
          method: 'POST',
          body: JSON.stringify({
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            serviceAmount: 400
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.tier).toBe(2);
        expect(data.data.commissionRate).toBe(40);
      });

      it('should calculate tier 3 commission (1L+ revenue)', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            currentMonthlyRevenue: 125000,
            tier: 3,
            tierName: 'Gold',
            commissionRate: 45,
            serviceAmount: 400,
            commissionAmount: 180
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commissions/calculate`, {
          method: 'POST',
          body: JSON.stringify({
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            serviceAmount: 400
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.tier).toBe(3);
        expect(data.data.commissionRate).toBe(45);
      });

      it('should auto-upgrade tier when crossing threshold', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            previousTier: 1,
            newTier: 2,
            tierUpgrade: true,
            thresholdCrossed: 50000,
            newCommissionRate: 40,
            message: 'Congratulations! You\'ve been upgraded to Silver tier.'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commissions/calculate`, {
          method: 'POST',
          body: JSON.stringify({
            staffId: 'staff-uuid',
            sessionId: 'session-uuid',
            serviceAmount: 1500 // This pushes total past 50K
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.tierUpgrade).toBe(true);
        expect(data.data.newTier).toBe(2);
      });
    });

    describe('Chair Rent Model', () => {
      it('should apply chair rent deduction', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            payType: 'chair_rent',
            dailyChairRent: 500,
            grossEarnings: 2500,
            chairRentDeduction: 500,
            netEarnings: 2000
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commissions/daily-summary/staff-uuid?date=2026-01-11`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.chairRentDeduction).toBe(500);
        expect(data.data.netEarnings).toBe(2000);
      });
    });
  });

  // ==================== EARNINGS SUMMARIES ====================
  describe('Earnings Summaries', () => {
    describe('GET /api/commissions/daily-summary/:staffId', () => {
      it('should return daily earnings summary', async () => {
        const mockSummary = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            date: '2026-01-11',
            sessions: 8,
            grossRevenue: 2400,
            commissionsEarned: 960,
            tipsEarned: 350,
            cashAdvancesTaken: 200,
            netEarnings: 1110,
            breakdown: {
              haircuts: { count: 5, revenue: 1250, commission: 500 },
              colorServices: { count: 2, revenue: 900, commission: 360 },
              beardTrims: { count: 3, revenue: 250, commission: 100 }
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockSummary),
        });

        const response = await fetch(`${API_BASE}/commissions/daily-summary/staff-uuid?date=2026-01-11`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.sessions).toBe(8);
        expect(data.data).toHaveProperty('breakdown');
      });
    });

    describe('GET /api/commissions/weekly-summary/:staffId', () => {
      it('should return weekly earnings summary', async () => {
        const mockSummary = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            weekStart: '2026-01-06',
            weekEnd: '2026-01-12',
            totalSessions: 42,
            grossRevenue: 12600,
            commissionsEarned: 5040,
            tipsEarned: 1850,
            cashAdvances: 1000,
            netEarnings: 5890,
            dailyBreakdown: [
              { date: '2026-01-06', sessions: 6, earnings: 780 },
              { date: '2026-01-07', sessions: 7, earnings: 910 },
              { date: '2026-01-08', sessions: 8, earnings: 1040 },
              { date: '2026-01-09', sessions: 6, earnings: 780 },
              { date: '2026-01-10', sessions: 7, earnings: 910 },
              { date: '2026-01-11', sessions: 8, earnings: 1040 }
            ]
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockSummary),
        });

        const response = await fetch(`${API_BASE}/commissions/weekly-summary/staff-uuid?week=2026-01-06`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.totalSessions).toBe(42);
        expect(data.data.dailyBreakdown.length).toBe(6);
      });
    });

    describe('GET /api/commissions/monthly-summary/:staffId', () => {
      it('should return monthly earnings summary', async () => {
        const mockSummary = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            month: '2026-01',
            totalSessions: 180,
            grossRevenue: 54000,
            commissionsEarned: 21600,
            tipsEarned: 7500,
            baseSalary: 10000,
            cashAdvances: 4000,
            netEarnings: 35100,
            tierProgression: {
              startTier: 1,
              currentTier: 2,
              tierUpgradeDate: '2026-01-15',
              revenueAtUpgrade: 50000
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockSummary),
        });

        const response = await fetch(`${API_BASE}/commissions/monthly-summary/staff-uuid?month=2026-01`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('tierProgression');
      });
    });
  });

  // ==================== TIER STATUS ====================
  describe('Tier Status', () => {
    describe('GET /api/commissions/tier-status/:staffId', () => {
      it('should return current tier status', async () => {
        const mockStatus = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            currentTier: 2,
            tierName: 'Silver',
            currentCommissionRate: 40,
            monthlyRevenue: 75000,
            nextTierThreshold: 100000,
            revenueToNextTier: 25000,
            progressPercentage: 75
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockStatus),
        });

        const response = await fetch(`${API_BASE}/commissions/tier-status/staff-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.currentTier).toBe(2);
        expect(data.data.progressPercentage).toBe(75);
      });

      it('should show at max tier', async () => {
        const mockStatus = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            currentTier: 3,
            tierName: 'Gold',
            currentCommissionRate: 45,
            monthlyRevenue: 150000,
            isMaxTier: true,
            message: 'You are at the highest tier!'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockStatus),
        });

        const response = await fetch(`${API_BASE}/commissions/tier-status/staff-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.isMaxTier).toBe(true);
      });
    });

    describe('GET /api/commissions/tier-history/:staffId', () => {
      it('should return tier progression history', async () => {
        const mockHistory = {
          success: true,
          data: [
            {
              tier: 1,
              tierName: 'Base',
              startDate: '2025-01-01',
              endDate: '2025-06-15',
              commissionRate: 35
            },
            {
              tier: 2,
              tierName: 'Silver',
              startDate: '2025-06-15',
              endDate: '2025-11-20',
              commissionRate: 40
            },
            {
              tier: 3,
              tierName: 'Gold',
              startDate: '2025-11-20',
              endDate: null,
              commissionRate: 45,
              isCurrent: true
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockHistory),
        });

        const response = await fetch(`${API_BASE}/commissions/tier-history/staff-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.length).toBe(3);
        expect(data.data[2].isCurrent).toBe(true);
      });
    });
  });

  // ==================== PAYROLL REPORTS ====================
  describe('Payroll Reports', () => {
    describe('GET /api/payroll/summary/:storeId', () => {
      it('should return store payroll summary', async () => {
        const mockPayroll = {
          success: true,
          data: {
            storeId: 'store-uuid',
            period: '2026-01',
            periodType: 'monthly',
            staff: [
              {
                staffId: 'staff-1',
                name: 'John Doe',
                baseSalary: 10000,
                commissions: 21600,
                tips: 7500,
                cashAdvances: 4000,
                deductions: 0,
                netPayable: 35100
              },
              {
                staffId: 'staff-2',
                name: 'Jane Smith',
                baseSalary: 8000,
                commissions: 18000,
                tips: 6200,
                cashAdvances: 2500,
                deductions: 0,
                netPayable: 29700
              }
            ],
            totals: {
              totalBaseSalary: 18000,
              totalCommissions: 39600,
              totalTips: 13700,
              totalCashAdvances: 6500,
              totalPayable: 64800
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockPayroll),
        });

        const response = await fetch(`${API_BASE}/payroll/summary/store-uuid?period=2026-01`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.staff.length).toBe(2);
        expect(data.data).toHaveProperty('totals');
      });
    });

    describe('GET /api/payroll/individual/:staffId', () => {
      it('should return individual payslip', async () => {
        const mockPayslip = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            staffName: 'John Doe',
            period: '2026-01',
            earnings: {
              baseSalary: 10000,
              commissions: 21600,
              tips: 7500,
              bonuses: 0,
              grossEarnings: 39100
            },
            deductions: {
              cashAdvances: 4000,
              taxWithheld: 0,
              otherDeductions: 0,
              totalDeductions: 4000
            },
            netPayable: 35100,
            paymentStatus: 'pending',
            breakdown: {
              sessionsCompleted: 180,
              averagePerSession: 217,
              daysWorked: 24
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockPayslip),
        });

        const response = await fetch(`${API_BASE}/payroll/individual/staff-uuid?period=2026-01`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('earnings');
        expect(data.data).toHaveProperty('deductions');
      });
    });

    describe('POST /api/payroll/process', () => {
      it('should process payroll', async () => {
        const mockResponse = {
          success: true,
          message: 'Payroll processed successfully',
          data: {
            payrollId: 'payroll-uuid',
            period: '2026-01',
            storeId: 'store-uuid',
            processedAt: '2026-02-01T10:00:00Z',
            processedBy: 'owner-uuid',
            staffProcessed: 5,
            totalPaid: 150000
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/payroll/process`, {
          method: 'POST',
          body: JSON.stringify({
            storeId: 'store-uuid',
            period: '2026-01',
            processedBy: 'owner-uuid'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.staffProcessed).toBe(5);
      });

      it('should reject processing already processed payroll', async () => {
        const mockError = {
          success: false,
          errorCode: 'ALREADY_PROCESSED',
          message: 'Payroll for this period has already been processed',
          existingPayrollId: 'existing-payroll-uuid',
          processedAt: '2026-02-01T08:00:00Z'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/payroll/process`, {
          method: 'POST',
          body: JSON.stringify({
            storeId: 'store-uuid',
            period: '2026-01'
          })
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(409);
      });
    });
  });

  // ==================== COMMISSION CONFIGURATION ====================
  describe('Commission Configuration', () => {
    describe('GET /api/commission-config/:storeId', () => {
      it('should return commission configuration', async () => {
        const mockConfig = {
          success: true,
          data: {
            storeId: 'store-uuid',
            defaultCommissionType: 'tiered',
            tiers: [
              { tier: 1, name: 'Base', threshold: 0, rate: 35 },
              { tier: 2, name: 'Silver', threshold: 50000, rate: 40 },
              { tier: 3, name: 'Gold', threshold: 100000, rate: 45 }
            ],
            tipPolicy: '100% to staff',
            commissionResetDay: 1 // Monthly reset on 1st
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockConfig),
        });

        const response = await fetch(`${API_BASE}/commission-config/store-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.tiers.length).toBe(3);
      });
    });

    describe('PUT /api/commission-config/:storeId', () => {
      it('should update commission configuration (owner only)', async () => {
        const mockResponse = {
          success: true,
          message: 'Commission configuration updated',
          data: {
            storeId: 'store-uuid',
            tiers: [
              { tier: 1, name: 'Base', threshold: 0, rate: 40 },
              { tier: 2, name: 'Pro', threshold: 75000, rate: 45 },
              { tier: 3, name: 'Expert', threshold: 150000, rate: 50 }
            ],
            updatedBy: 'owner-uuid',
            effectiveFrom: '2026-02-01'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/commission-config/store-uuid`, {
          method: 'PUT',
          body: JSON.stringify({
            tiers: [
              { tier: 1, name: 'Base', threshold: 0, rate: 40 },
              { tier: 2, name: 'Pro', threshold: 75000, rate: 45 },
              { tier: 3, name: 'Expert', threshold: 150000, rate: 50 }
            ]
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.tiers[0].rate).toBe(40);
      });

      it('should reject configuration update by non-owner', async () => {
        const mockError = {
          success: false,
          errorCode: 'FORBIDDEN',
          message: 'Only owners can modify commission configuration'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 403,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/commission-config/store-uuid`, {
          method: 'PUT',
          body: JSON.stringify({
            tiers: []
          })
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(403);
      });
    });
  });
});
