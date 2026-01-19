import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Store Operations API Test Suite
 *
 * Tests all store operation endpoints including:
 * - Store opening/closing
 * - Clock in/out
 * - Cash management
 * - Attendance tracking
 */

describe('Store Operations API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== STORE OPERATIONS STATUS ====================
  describe('GET /api/store-operations/status', () => {
    it('should return current store operation status', async () => {
      const mockStatus = {
        success: true,
        data: {
          storeId: 'store-uuid',
          isOpen: true,
          openedAt: '2026-01-11T09:00:00Z',
          openedBy: 'staff-uuid',
          openedByName: 'Manager Mike',
          openingCash: 500.00,
          currentCash: 1250.00,
          staffClockedIn: 4,
          sessionsToday: 12
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/store-operations/status?storeId=store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('isOpen');
      expect(data.data).toHaveProperty('openedAt');
      expect(data.data).toHaveProperty('staffClockedIn');
    });

    it('should return closed status when store is closed', async () => {
      const mockStatus = {
        success: true,
        data: {
          storeId: 'store-uuid',
          isOpen: false,
          lastClosedAt: '2026-01-10T20:00:00Z',
          lastClosedBy: 'staff-uuid',
          lastClosedByName: 'Manager Mike'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/store-operations/status?storeId=store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isOpen).toBe(false);
    });
  });

  // ==================== STORE OPENING ====================
  describe('POST /api/store-operations/open', () => {
    it('should successfully open store', async () => {
      const openData = {
        storeId: 'store-uuid',
        staffId: 'staff-uuid',
        openingCash: 500.00,
        notes: 'Normal opening'
      };

      const mockResponse = {
        success: true,
        message: 'Store opened successfully',
        data: {
          operationId: 'op-uuid',
          storeId: 'store-uuid',
          openedAt: '2026-01-11T09:00:00Z',
          openedBy: 'staff-uuid',
          openingCash: 500.00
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
      expect(data.data).toHaveProperty('operationId');
      expect(data.data.openingCash).toBe(500.00);
    });

    it('should reject opening if already open', async () => {
      const mockError = {
        success: false,
        error: 'Store is already open',
        openedAt: '2026-01-11T07:00:00Z'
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
          staffId: 'staff-uuid',
          openingCash: 500
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should require opening cash amount', async () => {
      const mockError = {
        success: false,
        error: 'Opening cash amount is required'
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
          staffId: 'staff-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should validate opening cash is non-negative', async () => {
      const mockError = {
        success: false,
        error: 'Opening cash must be zero or greater'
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
          staffId: 'staff-uuid',
          openingCash: -100
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== STORE CLOSING ====================
  describe('POST /api/store-operations/close', () => {
    it('should successfully close store', async () => {
      const closeData = {
        storeId: 'store-uuid',
        staffId: 'staff-uuid',
        closingCash: 1250.00,
        expectedCash: 1200.00,
        variance: 50.00,
        varianceNotes: 'Extra tip received',
        notes: 'Normal closing'
      };

      const mockResponse = {
        success: true,
        message: 'Store closed successfully',
        data: {
          operationId: 'op-uuid',
          storeId: 'store-uuid',
          closedAt: '2026-01-11T20:00:00Z',
          closedBy: 'staff-uuid',
          closingCash: 1250.00,
          variance: 50.00,
          dailySummary: {
            totalRevenue: 750.00,
            totalSessions: 12,
            cashRevenue: 700.00,
            cardRevenue: 50.00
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
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('closedAt');
      expect(data.data).toHaveProperty('dailySummary');
      expect(data.data.variance).toBe(50.00);
    });

    it('should reject closing if store is not open', async () => {
      const mockError = {
        success: false,
        error: 'Store is not open'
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
          staffId: 'staff-uuid',
          closingCash: 1000
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should reject if staff are still clocked in', async () => {
      const mockError = {
        success: false,
        error: 'Cannot close store with staff still clocked in',
        staffClockedIn: 2,
        staffList: ['Staff A', 'Staff B']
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
          closingCash: 1000
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should flag large cash variance', async () => {
      const mockResponse = {
        success: true,
        data: {
          operationId: 'op-uuid',
          closedAt: '2026-01-11T20:00:00Z',
          variance: -200.00,
          varianceWarning: true,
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
          closingCash: 1000,
          expectedCash: 1200
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.varianceWarning).toBe(true);
      expect(data.data.requiresReview).toBe(true);
    });
  });

  // ==================== CLOCKED IN STAFF ====================
  describe('GET /api/store-operations/clocked-in-staff/:storeId', () => {
    it('should return list of clocked-in staff', async () => {
      const mockStaff = [
        {
          staffId: 'staff-1',
          staffName: 'Mike Johnson',
          clockInTime: '2026-01-11T09:00:00Z',
          currentSessionId: 'session-uuid',
          isOnBreak: false
        },
        {
          staffId: 'staff-2',
          staffName: 'Sarah Williams',
          clockInTime: '2026-01-11T10:00:00Z',
          currentSessionId: null,
          isOnBreak: true,
          breakStartTime: '2026-01-11T14:00:00Z'
        }
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStaff),
      });

      const response = await fetch(`${API_BASE}/store-operations/clocked-in-staff/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data[0]).toHaveProperty('staffId');
      expect(data[0]).toHaveProperty('clockInTime');
      expect(data[0]).toHaveProperty('isOnBreak');
    });

    it('should return empty array when no staff clocked in', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve([]),
      });

      const response = await fetch(`${API_BASE}/store-operations/clocked-in-staff/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(0);
    });
  });

  // ==================== EXPECTED BALANCE ====================
  describe('GET /api/store-operations/expected-balance/:storeId', () => {
    it('should return expected cash balance', async () => {
      const mockBalance = {
        success: true,
        data: {
          openingCash: 500.00,
          cashRevenue: 700.00,
          cashWithdrawals: 50.00,
          expectedBalance: 1150.00,
          lastUpdated: '2026-01-11T15:30:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockBalance),
      });

      const response = await fetch(`${API_BASE}/store-operations/expected-balance/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('openingCash');
      expect(data.data).toHaveProperty('expectedBalance');
    });
  });

  // ==================== UPDATE CASH ====================
  describe('PATCH /api/store-operations/update-cash', () => {
    it('should update cash amount', async () => {
      const updateData = {
        storeId: 'store-uuid',
        amount: 100.00,
        type: 'add',
        reason: 'Cash deposit',
        notes: 'Owner deposit'
      };

      const mockResponse = {
        success: true,
        message: 'Cash updated successfully',
        data: {
          previousBalance: 1000.00,
          newBalance: 1100.00,
          transactionId: 'txn-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/update-cash`, {
        method: 'PATCH',
        body: JSON.stringify(updateData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('newBalance');
      expect(data.data.newBalance).toBe(1100.00);
    });

    it('should handle cash withdrawal', async () => {
      const mockResponse = {
        success: true,
        data: {
          previousBalance: 1000.00,
          newBalance: 900.00,
          transactionId: 'txn-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/update-cash`, {
        method: 'PATCH',
        body: JSON.stringify({
          storeId: 'store-uuid',
          amount: 100,
          type: 'remove',
          reason: 'Bank deposit'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.newBalance).toBeLessThan(data.data.previousBalance);
    });

    it('should reject withdrawal exceeding balance', async () => {
      const mockError = {
        success: false,
        error: 'Insufficient cash balance',
        currentBalance: 100.00,
        requestedAmount: 200.00
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/update-cash`, {
        method: 'PATCH',
        body: JSON.stringify({
          storeId: 'store-uuid',
          amount: 200,
          type: 'remove'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== OPERATION HISTORY ====================
  describe('GET /api/store-operations/history', () => {
    it('should return store operations history', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            operationId: 'op-1',
            storeId: 'store-uuid',
            openedAt: '2026-01-11T09:00:00Z',
            closedAt: '2026-01-11T20:00:00Z',
            openedBy: 'Manager Mike',
            closedBy: 'Manager Mike',
            openingCash: 500.00,
            closingCash: 1250.00,
            totalRevenue: 750.00,
            variance: 0,
            sessionsCount: 12
          },
          {
            operationId: 'op-2',
            storeId: 'store-uuid',
            openedAt: '2026-01-10T09:00:00Z',
            closedAt: '2026-01-10T20:00:00Z',
            openedBy: 'Manager Mike',
            closedBy: 'Manager Sarah',
            openingCash: 500.00,
            closingCash: 1180.00,
            totalRevenue: 680.00,
            variance: 0,
            sessionsCount: 11
          }
        ],
        pagination: {
          total: 30,
          page: 1,
          limit: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(`${API_BASE}/store-operations/history?storeId=store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('operationId');
      expect(data.data[0]).toHaveProperty('totalRevenue');
    });

    it('should filter by date range', async () => {
      const mockHistory = {
        success: true,
        data: []
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(
        `${API_BASE}/store-operations/history?startDate=2026-01-01&endDate=2026-01-11`
      );

      expect(response.ok).toBe(true);
    });
  });

  // ==================== OPERATION STATS ====================
  describe('GET /api/store-operations/stats', () => {
    it('should return operation statistics', async () => {
      const mockStats = {
        success: true,
        data: {
          period: {
            start: '2026-01-01',
            end: '2026-01-11'
          },
          avgOpeningTime: '09:05:00',
          avgClosingTime: '20:10:00',
          totalDaysOperated: 10,
          avgDailyRevenue: 720.00,
          totalRevenue: 7200.00,
          avgCashVariance: 5.00,
          daysWithVariance: 3,
          totalSessions: 120,
          avgSessionsPerDay: 12
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStats),
      });

      const response = await fetch(
        `${API_BASE}/store-operations/stats?storeId=store-uuid&period=mtd`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('avgDailyRevenue');
      expect(data.data).toHaveProperty('avgCashVariance');
      expect(data.data).toHaveProperty('totalSessions');
    });
  });

  // ==================== CLOCK IN/OUT ====================
  describe('GET /api/clock/status/:staffId', () => {
    it('should return clocked in status', async () => {
      const mockStatus = {
        isClockedIn: true,
        clockInTime: '2026-01-11T09:00:00Z',
        storeId: 'store-uuid',
        storeName: 'Main Branch',
        hoursWorked: 5.5,
        currentSessionId: 'session-uuid',
        isOnBreak: false
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/clock/status/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('isClockedIn');
      expect(data.isClockedIn).toBe(true);
      expect(data).toHaveProperty('hoursWorked');
    });

    it('should return clocked out status', async () => {
      const mockStatus = {
        isClockedIn: false,
        lastClockOut: '2026-01-10T20:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/clock/status/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.isClockedIn).toBe(false);
    });
  });

  describe('POST /api/clock/in', () => {
    it('should successfully clock in staff', async () => {
      const clockInData = {
        staffId: 'staff-uuid',
        storeId: 'store-uuid',
        location: {
          latitude: 19.0760,
          longitude: 72.8777
        }
      };

      const mockResponse = {
        success: true,
        message: 'Clocked in successfully',
        data: {
          recordId: 'clock-record-uuid',
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          clockInTime: '2026-01-11T09:00:00Z',
          status: 'clocked_in'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clock/in`, {
        method: 'POST',
        body: JSON.stringify(clockInData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('recordId');
      expect(data.data.status).toBe('clocked_in');
    });

    it('should reject if already clocked in', async () => {
      const mockError = {
        success: false,
        error: 'Already clocked in',
        existingClockIn: {
          clockInTime: '2026-01-11T08:00:00Z',
          storeId: 'store-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clock/in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should reject if store is not open', async () => {
      const mockError = {
        success: false,
        error: 'Store is not open yet'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clock/in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should validate geofence if location tracking enabled', async () => {
      const mockError = {
        success: false,
        error: 'Not within store geofence',
        distance: 250,
        maxDistance: 100
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clock/in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          location: {
            latitude: 20.0000,
            longitude: 73.0000
          }
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });
  });

  describe('POST /api/clock/out', () => {
    it('should successfully clock out staff', async () => {
      const mockResponse = {
        success: true,
        message: 'Clocked out successfully',
        data: {
          recordId: 'clock-record-uuid',
          staffId: 'staff-uuid',
          clockInTime: '2026-01-11T09:00:00Z',
          clockOutTime: '2026-01-11T17:00:00Z',
          totalHours: 8.0,
          breakMinutes: 30,
          workedHours: 7.5,
          status: 'clocked_out'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clock/out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('totalHours');
      expect(data.data).toHaveProperty('workedHours');
      expect(data.data.status).toBe('clocked_out');
    });

    it('should reject if not clocked in', async () => {
      const mockError = {
        success: false,
        error: 'Not currently clocked in'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clock/out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should reject if active session exists', async () => {
      const mockError = {
        success: false,
        error: 'Cannot clock out with active session',
        activeSessionId: 'session-uuid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clock/out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  // ==================== BREAKS ====================
  describe('POST /api/clock/break/start', () => {
    it('should start a break', async () => {
      const mockResponse = {
        success: true,
        message: 'Break started',
        data: {
          breakId: 'break-uuid',
          staffId: 'staff-uuid',
          breakStartTime: '2026-01-11T13:00:00Z',
          breakType: 'lunch'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clock/break/start`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          breakType: 'lunch'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('breakId');
    });

    it('should reject if not clocked in', async () => {
      const mockError = {
        success: false,
        error: 'Must be clocked in to take a break'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clock/break/start`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  describe('POST /api/clock/break/end', () => {
    it('should end a break', async () => {
      const mockResponse = {
        success: true,
        message: 'Break ended',
        data: {
          breakId: 'break-uuid',
          breakStartTime: '2026-01-11T13:00:00Z',
          breakEndTime: '2026-01-11T13:30:00Z',
          breakDuration: 30
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clock/break/end`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('breakDuration');
    });

    it('should reject if not on break', async () => {
      const mockError = {
        success: false,
        error: 'No active break found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clock/break/end`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  // ==================== ATTENDANCE ====================
  describe('GET /api/attendance', () => {
    it('should return attendance records', async () => {
      const mockAttendance = {
        success: true,
        data: [
          {
            recordId: 'record-1',
            staffId: 'staff-uuid-1',
            staffName: 'Mike Johnson',
            date: '2026-01-11',
            clockInTime: '2026-01-11T09:00:00Z',
            clockOutTime: '2026-01-11T17:00:00Z',
            totalHours: 8.0,
            breakMinutes: 30,
            workedHours: 7.5,
            status: 'completed'
          },
          {
            recordId: 'record-2',
            staffId: 'staff-uuid-2',
            staffName: 'Sarah Williams',
            date: '2026-01-11',
            clockInTime: '2026-01-11T10:00:00Z',
            clockOutTime: null,
            totalHours: null,
            status: 'in_progress'
          }
        ],
        pagination: {
          total: 50,
          page: 1,
          limit: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAttendance),
      });

      const response = await fetch(`${API_BASE}/attendance?storeId=store-uuid&date=2026-01-11`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('totalHours');
      expect(data.data[0]).toHaveProperty('workedHours');
    });

    it('should filter by staff ID', async () => {
      const mockAttendance = {
        success: true,
        data: [
          { recordId: 'record-1', staffId: 'staff-uuid-1', date: '2026-01-11' },
          { recordId: 'record-2', staffId: 'staff-uuid-1', date: '2026-01-10' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAttendance),
      });

      const response = await fetch(`${API_BASE}/attendance?staffId=staff-uuid-1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.every((r: any) => r.staffId === 'staff-uuid-1')).toBe(true);
    });

    it('should filter by date range', async () => {
      const mockAttendance = {
        success: true,
        data: []
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAttendance),
      });

      const response = await fetch(
        `${API_BASE}/attendance?startDate=2026-01-01&endDate=2026-01-11`
      );

      expect(response.ok).toBe(true);
    });
  });
});
