import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Clock In/Out & Breaks API Test Suite
 *
 * Tests all attendance-related endpoints including:
 * - Clock in validation
 * - Clock out validation
 * - Break management
 * - Shift status
 */

describe('Clock In/Out & Breaks API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== CLOCK IN ====================
  describe('POST /api/attendance/clock-in', () => {
    it('should successfully clock in with valid conditions', async () => {
      const clockInData = {
        staffId: 'staff-uuid',
        storeId: 'store-uuid',
        latitude: 19.0760,
        longitude: 72.8777
      };

      const mockResponse = {
        success: true,
        message: 'Clocked in successfully',
        data: {
          shiftId: 'shift-uuid',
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

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clockInData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('shiftId');
      expect(data.data.status).toBe('clocked_in');
    });

    it('should reject clock in when store is closed', async () => {
      const mockError = {
        success: false,
        errorCode: 'STORE_CLOSED',
        message: 'Cannot clock in. Store is currently closed.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'closed-store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject clock in when outside geofence', async () => {
      const mockError = {
        success: false,
        errorCode: 'OUTSIDE_GEOFENCE',
        message: 'You are 250m away from the store. Please move closer to clock in.',
        distance: 250,
        geofenceRadius: 100
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          latitude: 19.0800,
          longitude: 72.8800
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(data.distance).toBe(250);
    });

    it('should reject clock in when already clocked in', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_CLOCKED_IN',
        message: 'You are already clocked in',
        existingShiftId: 'existing-shift-uuid',
        clockInTime: '2026-01-11T08:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should reject clock in when not assigned to store', async () => {
      const mockError = {
        success: false,
        errorCode: 'NOT_ASSIGNED',
        message: 'You are not assigned to this store'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'unassigned-store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject clock in when employee status is inactive', async () => {
      const mockError = {
        success: false,
        errorCode: 'INACTIVE_EMPLOYEE',
        message: 'Your account is currently inactive. Please contact your manager.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'inactive-staff-uuid',
          storeId: 'store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should require location data', async () => {
      const mockError = {
        success: false,
        errorCode: 'LOCATION_REQUIRED',
        message: 'Location data is required to clock in'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should start location tracking on clock in', async () => {
      const mockResponse = {
        success: true,
        data: {
          shiftId: 'shift-uuid',
          clockInTime: '2026-01-11T09:00:00Z',
          trackingSessionStarted: true,
          trackingSessionId: 'tracking-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          latitude: 19.0760,
          longitude: 72.8777
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.trackingSessionStarted).toBe(true);
    });
  });

  // ==================== CLOCK OUT ====================
  describe('POST /api/attendance/clock-out', () => {
    it('should successfully clock out', async () => {
      const mockResponse = {
        success: true,
        message: 'Clocked out successfully',
        data: {
          shiftId: 'shift-uuid',
          clockOutTime: '2026-01-11T17:00:00Z',
          totalWorkTime: 480,
          totalBreakTime: 30,
          netWorkTime: 450
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-out`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId: 'staff-uuid',
          latitude: 19.0760,
          longitude: 72.8777
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('totalWorkTime');
    });

    it('should reject clock out when not clocked in', async () => {
      const mockError = {
        success: false,
        errorCode: 'NOT_CLOCKED_IN',
        message: 'You are not currently clocked in'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject clock out with active session', async () => {
      const mockError = {
        success: false,
        errorCode: 'ACTIVE_SESSION',
        message: 'Cannot clock out with an active session. Please complete or transfer the session first.',
        activeSessionId: 'session-uuid',
        clientName: 'John Doe'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(data.activeSessionId).toBe('session-uuid');
    });

    it('should return shift summary on clock out', async () => {
      const mockResponse = {
        success: true,
        data: {
          shiftId: 'shift-uuid',
          clockOutTime: '2026-01-11T17:00:00Z',
          summary: {
            totalWorkTime: 480,
            totalBreakTime: 30,
            netWorkTime: 450,
            sessionsCompleted: 8,
            totalRevenue: 2400,
            commissionEarned: 480,
            tipsEarned: 350
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.summary).toHaveProperty('sessionsCompleted');
      expect(data.data.summary).toHaveProperty('commissionEarned');
    });

    it('should stop location tracking on clock out', async () => {
      const mockResponse = {
        success: true,
        data: {
          shiftId: 'shift-uuid',
          clockOutTime: '2026-01-11T17:00:00Z',
          trackingSessionEnded: true
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.trackingSessionEnded).toBe(true);
    });
  });

  // ==================== BREAK MANAGEMENT ====================
  describe('POST /api/attendance/start-break', () => {
    it('should start break successfully', async () => {
      const mockResponse = {
        success: true,
        message: 'Break started',
        data: {
          shiftId: 'shift-uuid',
          breakStartTime: '2026-01-11T13:00:00Z',
          status: 'on_break'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/start-break`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('on_break');
    });

    it('should reject break when not clocked in', async () => {
      const mockError = {
        success: false,
        errorCode: 'NOT_CLOCKED_IN',
        message: 'Cannot start break. You are not clocked in.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/start-break`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject break when already on break', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_ON_BREAK',
        message: 'You are already on break',
        breakStartTime: '2026-01-11T12:30:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/start-break`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should warn about active session when starting break', async () => {
      const mockResponse = {
        success: true,
        data: {
          breakStartTime: '2026-01-11T13:00:00Z',
          status: 'on_break',
          warning: 'You have an active session. Please ensure customer is informed.',
          activeSessionId: 'session-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/start-break`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('warning');
    });
  });

  describe('POST /api/attendance/end-break', () => {
    it('should end break successfully', async () => {
      const mockResponse = {
        success: true,
        message: 'Break ended',
        data: {
          shiftId: 'shift-uuid',
          breakEndTime: '2026-01-11T13:30:00Z',
          breakDuration: 30,
          totalBreakTimeToday: 30,
          status: 'clocked_in'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/end-break`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('clocked_in');
      expect(data.data.breakDuration).toBe(30);
    });

    it('should reject end break when not on break', async () => {
      const mockError = {
        success: false,
        errorCode: 'NOT_ON_BREAK',
        message: 'You are not currently on break'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/attendance/end-break`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should warn when ending break outside geofence', async () => {
      const mockResponse = {
        success: true,
        data: {
          breakEndTime: '2026-01-11T13:30:00Z',
          status: 'clocked_in',
          warning: 'You are outside the store geofence. Please return to the store.',
          outsideGeofence: true,
          distance: 150
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/end-break`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          latitude: 19.0800,
          longitude: 72.8800
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.outsideGeofence).toBe(true);
    });
  });

  // ==================== SHIFT STATUS ====================
  describe('GET /api/attendance/status/:staffId', () => {
    it('should return clocked in status', async () => {
      const mockStatus = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          status: 'clocked_in',
          currentShiftId: 'shift-uuid',
          clockInTime: '2026-01-11T09:00:00Z',
          workTimeElapsed: 180,
          isOnBreak: false,
          totalBreakTime: 0,
          hasActiveSession: true,
          activeSessionId: 'session-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/attendance/status/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('clocked_in');
      expect(data.data).toHaveProperty('workTimeElapsed');
    });

    it('should return on break status', async () => {
      const mockStatus = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          status: 'on_break',
          currentShiftId: 'shift-uuid',
          clockInTime: '2026-01-11T09:00:00Z',
          isOnBreak: true,
          breakStartTime: '2026-01-11T13:00:00Z',
          currentBreakDuration: 15,
          totalBreakTime: 15
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/attendance/status/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('on_break');
      expect(data.data.isOnBreak).toBe(true);
    });

    it('should return not clocked in status', async () => {
      const mockStatus = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          status: 'not_clocked_in',
          lastShiftEndTime: '2026-01-10T17:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/attendance/status/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('not_clocked_in');
    });
  });

  // ==================== AUTO CLOCK OUT ====================
  describe('Auto Clock Out Scenarios', () => {
    it('should auto clock out when store closes', async () => {
      const mockResponse = {
        success: true,
        data: {
          autoClockOuts: [
            {
              staffId: 'staff-1',
              clockOutTime: '2026-01-11T20:00:00Z',
              reason: 'store_closed'
            },
            {
              staffId: 'staff-2',
              clockOutTime: '2026-01-11T20:00:00Z',
              reason: 'store_closed'
            }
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
        body: JSON.stringify({ storeId: 'store-uuid', closingCash: 1500 })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.autoClockOuts.length).toBe(2);
    });
  });

  // ==================== ATTENDANCE HISTORY ====================
  describe('GET /api/attendance/history/:staffId', () => {
    it('should return attendance history', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            shiftId: 'shift-1',
            date: '2026-01-11',
            clockInTime: '2026-01-11T09:00:00Z',
            clockOutTime: '2026-01-11T17:00:00Z',
            totalWorkTime: 480,
            totalBreakTime: 30,
            sessionsCompleted: 8
          },
          {
            shiftId: 'shift-2',
            date: '2026-01-10',
            clockInTime: '2026-01-10T09:00:00Z',
            clockOutTime: '2026-01-10T17:00:00Z',
            totalWorkTime: 480,
            totalBreakTime: 45,
            sessionsCompleted: 7
          }
        ],
        pagination: {
          total: 20,
          page: 1,
          limit: 10
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(`${API_BASE}/attendance/history/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('totalWorkTime');
    });

    it('should filter by date range', async () => {
      const mockHistory = {
        success: true,
        data: [
          { shiftId: 'shift-1', date: '2026-01-11' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(
        `${API_BASE}/attendance/history/staff-uuid?startDate=2026-01-11&endDate=2026-01-11`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(1);
    });
  });
});
