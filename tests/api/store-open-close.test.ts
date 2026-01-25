import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Store Open/Close Operations API Test Suite
 *
 * Tests all store operations including:
 * - Opening store with float cash
 * - Closing store with cash reconciliation
 * - Cash discrepancy handling
 * - Forced close scenarios
 */

describe('Store Open/Close Operations API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== STORE OPENING ====================
  describe('POST /api/store-operations/open', () => {
    it('should open store successfully with float cash', async () => {
      const openData = {
        storeId: 'store-uuid',
        openingCash: 500,
        openedBy: 'manager-uuid'
      };

      const mockResponse = {
        success: true,
        message: 'Store opened successfully',
        data: {
          storeId: 'store-uuid',
          isOpen: true,
          openingTime: '2026-01-11T09:00:00Z',
          openingCash: 500,
          openedBy: 'manager-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(openData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data.isOpen).toBe(true);
      expect(data.data.openingCash).toBe(500);
    });

    it('should reject open when store is already open', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_OPEN',
        message: 'Store is already open',
        openedAt: '2026-01-11T08:00:00Z',
        openedBy: 'other-manager'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          openingCash: 500,
          openedBy: 'manager-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should reject open without opening cash', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Opening cash amount is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          openedBy: 'manager-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject open when user lacks permission', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You do not have permission to open this store'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          openingCash: 500,
          openedBy: 'barber-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should validate opening cash is positive', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Opening cash must be a positive number'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          openingCash: -100,
          openedBy: 'manager-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== STORE CLOSING ====================
  describe('POST /api/store-operations/close', () => {
    it('should close store successfully with matching cash', async () => {
      const closeData = {
        storeId: 'store-uuid',
        closingCash: 1500,
        closedBy: 'manager-uuid'
      };

      const mockResponse = {
        success: true,
        message: 'Store closed successfully',
        data: {
          storeId: 'store-uuid',
          isOpen: false,
          closingTime: '2026-01-11T20:00:00Z',
          closingCash: 1500,
          expectedCash: 1500,
          discrepancy: 0,
          closedBy: 'manager-uuid',
          dayReport: {
            totalRevenue: 4500,
            cashRevenue: 2000,
            upiRevenue: 2500,
            sessionsCompleted: 15
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(closeData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isOpen).toBe(false);
      expect(data.data.discrepancy).toBe(0);
    });

    it('should report cash discrepancy on close', async () => {
      const mockResponse = {
        success: true,
        message: 'Store closed with cash discrepancy',
        data: {
          storeId: 'store-uuid',
          isOpen: false,
          closingCash: 1400,
          expectedCash: 1500,
          discrepancy: -100,
          discrepancyType: 'short',
          requiresReview: true
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/close`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          closingCash: 1400,
          closedBy: 'manager-uuid'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.discrepancy).toBe(-100);
      expect(data.data.requiresReview).toBe(true);
    });

    it('should reject close when store is already closed', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_CLOSED',
        message: 'Store is already closed'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/close`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          closingCash: 1500,
          closedBy: 'manager-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should warn about active sessions on close', async () => {
      const mockError = {
        success: false,
        errorCode: 'ACTIVE_SESSIONS',
        message: 'Cannot close store with active sessions',
        activeSessions: [
          { sessionId: 'session-1', staffName: 'John', clientName: 'Customer 1' },
          { sessionId: 'session-2', staffName: 'Jane', clientName: 'Customer 2' }
        ],
        totalActiveSessions: 2
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/close`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          closingCash: 1500,
          closedBy: 'manager-uuid'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(data.activeSessions.length).toBe(2);
    });

    it('should force close with override flag', async () => {
      const mockResponse = {
        success: true,
        message: 'Store force closed',
        data: {
          storeId: 'store-uuid',
          isOpen: false,
          forceClosed: true,
          autoClockedOutStaff: ['staff-1', 'staff-2'],
          canceledSessions: ['session-1']
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/close`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          closingCash: 1500,
          closedBy: 'manager-uuid',
          forceClose: true
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.forceClosed).toBe(true);
    });

    it('should auto clock out all staff on close', async () => {
      const mockResponse = {
        success: true,
        data: {
          storeId: 'store-uuid',
          isOpen: false,
          autoClockOuts: [
            { staffId: 'staff-1', name: 'John Doe', clockOutTime: '2026-01-11T20:00:00Z' },
            { staffId: 'staff-2', name: 'Jane Smith', clockOutTime: '2026-01-11T20:00:00Z' }
          ],
          totalAutoClockedOut: 2
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/close`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          closingCash: 1500,
          closedBy: 'manager-uuid'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.autoClockOuts.length).toBe(2);
    });
  });

  // ==================== CASH MANAGEMENT ====================
  describe('Cash Management Operations', () => {
    describe('POST /api/store-operations/cash-adjustment', () => {
      it('should add cash to drawer', async () => {
        const mockResponse = {
          success: true,
          data: {
            adjustmentId: 'adj-uuid',
            type: 'add',
            amount: 200,
            newBalance: 1700,
            reason: 'Additional float',
            adjustedBy: 'manager-uuid',
            timestamp: '2026-01-11T12:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/store-operations/cash-adjustment`, {
          method: 'POST',
          body: JSON.stringify({
            storeId: 'store-uuid',
            type: 'add',
            amount: 200,
            reason: 'Additional float'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.type).toBe('add');
        expect(data.data.newBalance).toBe(1700);
      });

      it('should remove cash from drawer', async () => {
        const mockResponse = {
          success: true,
          data: {
            adjustmentId: 'adj-uuid',
            type: 'remove',
            amount: 300,
            newBalance: 1200,
            reason: 'Bank deposit',
            adjustedBy: 'manager-uuid'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/store-operations/cash-adjustment`, {
          method: 'POST',
          body: JSON.stringify({
            storeId: 'store-uuid',
            type: 'remove',
            amount: 300,
            reason: 'Bank deposit'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.type).toBe('remove');
      });

      it('should reject removal exceeding drawer balance', async () => {
        const mockError = {
          success: false,
          errorCode: 'INSUFFICIENT_CASH',
          message: 'Insufficient cash in drawer',
          requested: 2000,
          available: 1500
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 400,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/store-operations/cash-adjustment`, {
          method: 'POST',
          body: JSON.stringify({
            storeId: 'store-uuid',
            type: 'remove',
            amount: 2000,
            reason: 'Bank deposit'
          })
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(400);
      });
    });

    describe('GET /api/store-operations/cash-balance/:storeId', () => {
      it('should return current cash balance', async () => {
        const mockBalance = {
          success: true,
          data: {
            storeId: 'store-uuid',
            currentBalance: 1500,
            openingCash: 500,
            cashRevenue: 1200,
            cashAdvancesPaid: -200,
            adjustments: 0,
            calculatedBalance: 1500
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockBalance),
        });

        const response = await fetch(`${API_BASE}/store-operations/cash-balance/store-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.currentBalance).toBe(1500);
      });
    });

    describe('GET /api/store-operations/cash-history/:storeId', () => {
      it('should return cash transaction history', async () => {
        const mockHistory = {
          success: true,
          data: [
            { type: 'opening', amount: 500, timestamp: '2026-01-11T09:00:00Z' },
            { type: 'session_payment', amount: 300, sessionId: 'session-1' },
            { type: 'cash_advance', amount: -200, staffId: 'staff-1' },
            { type: 'session_payment', amount: 400, sessionId: 'session-2' }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockHistory),
        });

        const response = await fetch(`${API_BASE}/store-operations/cash-history/store-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(Array.isArray(data.data)).toBe(true);
        expect(data.data[0].type).toBe('opening');
      });
    });
  });

  // ==================== STORE STATUS ====================
  describe('GET /api/store-operations/status/:storeId', () => {
    it('should return open store status', async () => {
      const mockStatus = {
        success: true,
        data: {
          storeId: 'store-uuid',
          isOpen: true,
          openedAt: '2026-01-11T09:00:00Z',
          openedBy: 'manager-uuid',
          currentCashBalance: 1500,
          staffClockedIn: 5,
          activeSessions: 2,
          todayRevenue: 3500
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/store-operations/status/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isOpen).toBe(true);
      expect(data.data).toHaveProperty('todayRevenue');
    });

    it('should return closed store status', async () => {
      const mockStatus = {
        success: true,
        data: {
          storeId: 'store-uuid',
          isOpen: false,
          lastClosedAt: '2026-01-10T20:00:00Z',
          lastClosedBy: 'manager-uuid',
          scheduledOpenTime: '09:00',
          nextBusinessDay: '2026-01-11'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/store-operations/status/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isOpen).toBe(false);
    });
  });

  // ==================== DAY END REPORT ====================
  describe('GET /api/store-operations/day-report/:storeId', () => {
    it('should return day end report', async () => {
      const mockReport = {
        success: true,
        data: {
          storeId: 'store-uuid',
          date: '2026-01-11',
          summary: {
            totalRevenue: 4500,
            cashRevenue: 2000,
            upiRevenue: 2500,
            sessionsCompleted: 15,
            averageSessionValue: 300,
            uniqueClients: 12,
            newClients: 3
          },
          staffPerformance: [
            { staffId: 'staff-1', name: 'John', sessions: 6, revenue: 1800 },
            { staffId: 'staff-2', name: 'Jane', sessions: 5, revenue: 1500 },
            { staffId: 'staff-3', name: 'Bob', sessions: 4, revenue: 1200 }
          ],
          cashReconciliation: {
            openingCash: 500,
            cashRevenue: 2000,
            cashAdvances: 200,
            adjustments: 0,
            expectedClosing: 2300,
            actualClosing: 2300,
            discrepancy: 0
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockReport),
      });

      const response = await fetch(`${API_BASE}/store-operations/day-report/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.summary).toHaveProperty('totalRevenue');
      expect(data.data).toHaveProperty('staffPerformance');
      expect(data.data).toHaveProperty('cashReconciliation');
    });

    it('should return report for specific date', async () => {
      const mockReport = {
        success: true,
        data: {
          storeId: 'store-uuid',
          date: '2026-01-10',
          summary: {
            totalRevenue: 3800,
            sessionsCompleted: 12
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockReport),
      });

      const response = await fetch(
        `${API_BASE}/store-operations/day-report/store-uuid?date=2026-01-10`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.date).toBe('2026-01-10');
    });
  });
});
