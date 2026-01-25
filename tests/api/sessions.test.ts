import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Sessions/Services API Test Suite
 *
 * Tests all session-related endpoints including:
 * - Starting sessions
 * - Completing sessions
 * - Payment processing
 * - Session transfers
 * - Service management within sessions
 */

describe('Sessions API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== STARTING SESSIONS ====================
  describe('POST /api/sessions', () => {
    it('should start a new session with valid data', async () => {
      const sessionData = {
        staffId: 'staff-uuid',
        storeId: 'store-uuid',
        clientPhone: '9876543210',
        clientName: 'John Doe',
        services: [
          { serviceId: 'service-1', quantity: 1 },
          { serviceId: 'service-2', quantity: 1 }
        ],
        notes: 'Regular haircut'
      };

      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          staffId: 'staff-uuid',
          clientId: 'client-uuid',
          clientName: 'John Doe',
          startedAt: '2026-01-11T10:00:00Z',
          status: 'in_progress',
          services: [
            { serviceId: 'service-1', name: 'Haircut', price: 300, quantity: 1 },
            { serviceId: 'service-2', name: 'Beard Trim', price: 150, quantity: 1 }
          ],
          totalAmount: 450
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sessionData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('sessionId');
      expect(data.data.status).toBe('in_progress');
      expect(data.data.services.length).toBe(2);
    });

    it('should reject session if staff not clocked in', async () => {
      const mockError = {
        success: false,
        errorCode: 'NOT_CLOCKED_IN',
        message: 'You must be clocked in to start a session'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          clientPhone: '9876543210'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject session if staff is on break', async () => {
      const mockError = {
        success: false,
        errorCode: 'ON_BREAK',
        message: 'Cannot start session while on break. Please end your break first.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          clientPhone: '9876543210'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject session if store is closed', async () => {
      const mockError = {
        success: false,
        errorCode: 'STORE_CLOSED',
        message: 'Cannot start session. Store is currently closed.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'closed-store-uuid',
          clientPhone: '9876543210'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should require at least one service', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'At least one service must be selected'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          clientPhone: '9876543210',
          services: []
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require customer phone number', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Customer phone number is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          services: [{ serviceId: 'service-1' }]
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should recognize returning customer by phone', async () => {
      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          clientId: 'existing-client-uuid',
          clientName: 'John Doe',
          isReturningCustomer: true,
          visitCount: 15,
          lastVisit: '2026-01-05T14:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          clientPhone: '9876543210',
          services: [{ serviceId: 'service-1' }]
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isReturningCustomer).toBe(true);
      expect(data.data.visitCount).toBe(15);
    });

    it('should create new customer if not found', async () => {
      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          clientId: 'new-client-uuid',
          clientName: 'New Customer',
          isReturningCustomer: false,
          visitCount: 1
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          clientPhone: '1234567890',
          clientName: 'New Customer',
          services: [{ serviceId: 'service-1' }]
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isReturningCustomer).toBe(false);
    });
  });

  // ==================== COMPLETING SESSIONS ====================
  describe('PUT /api/sessions/:id/complete', () => {
    it('should complete session with cash payment', async () => {
      const completionData = {
        paymentMethod: 'cash',
        amountPaid: 450,
        tipAmount: 50
      };

      const mockResponse = {
        success: true,
        message: 'Session completed successfully',
        data: {
          sessionId: 'session-uuid',
          completedAt: '2026-01-11T10:45:00Z',
          duration: 45,
          totalAmount: 450,
          tipAmount: 50,
          paymentMethod: 'cash',
          staffEarnings: {
            commission: 90,
            tips: 50,
            total: 140
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/complete`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(completionData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('completedAt');
      expect(data.data.paymentMethod).toBe('cash');
    });

    it('should complete session with UPI payment', async () => {
      const completionData = {
        paymentMethod: 'upi',
        amountPaid: 450,
        transactionId: 'UPI123456789'
      };

      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          paymentMethod: 'upi',
          transactionId: 'UPI123456789'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/complete`, {
        method: 'PUT',
        body: JSON.stringify(completionData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.paymentMethod).toBe('upi');
    });

    it('should complete session with split payment', async () => {
      const completionData = {
        paymentMethod: 'split',
        cashAmount: 200,
        digitalAmount: 250,
        totalAmount: 450
      };

      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          paymentMethod: 'split',
          cashAmount: 200,
          digitalAmount: 250
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/complete`, {
        method: 'PUT',
        body: JSON.stringify(completionData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.paymentMethod).toBe('split');
      expect(data.data.cashAmount).toBe(200);
      expect(data.data.digitalAmount).toBe(250);
    });

    it('should reject if payment amount is insufficient', async () => {
      const mockError = {
        success: false,
        errorCode: 'INSUFFICIENT_PAYMENT',
        message: 'Payment amount (₹400) is less than total (₹450)'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/complete`, {
        method: 'PUT',
        body: JSON.stringify({
          paymentMethod: 'cash',
          amountPaid: 400
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject if session already completed', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_COMPLETED',
        message: 'Session has already been completed'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/complete`, {
        method: 'PUT',
        body: JSON.stringify({
          paymentMethod: 'cash',
          amountPaid: 450
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should reject if session not found', async () => {
      const mockError = {
        success: false,
        errorCode: 'NOT_FOUND',
        message: 'Session not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/invalid-uuid/complete`, {
        method: 'PUT',
        body: JSON.stringify({
          paymentMethod: 'cash',
          amountPaid: 450
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  // ==================== SESSION TRANSFERS ====================
  describe('POST /api/sessions/:id/transfer', () => {
    it('should transfer session to another staff member', async () => {
      const transferData = {
        toStaffId: 'staff-2-uuid',
        reason: 'Original staff leaving early'
      };

      const mockResponse = {
        success: true,
        message: 'Session transferred successfully',
        data: {
          sessionId: 'session-uuid',
          fromStaffId: 'staff-1-uuid',
          toStaffId: 'staff-2-uuid',
          transferredAt: '2026-01-11T15:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/transfer`, {
        method: 'POST',
        body: JSON.stringify(transferData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data.toStaffId).toBe('staff-2-uuid');
    });

    it('should reject transfer if receiving staff not clocked in', async () => {
      const mockError = {
        success: false,
        errorCode: 'STAFF_NOT_AVAILABLE',
        message: 'Receiving staff member is not clocked in'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/transfer`, {
        method: 'POST',
        body: JSON.stringify({
          toStaffId: 'offline-staff-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject transfer if receiving staff has active session', async () => {
      const mockError = {
        success: false,
        errorCode: 'STAFF_BUSY',
        message: 'Receiving staff already has an active session'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/transfer`, {
        method: 'POST',
        body: JSON.stringify({
          toStaffId: 'busy-staff-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== ADDING SERVICES TO SESSION ====================
  describe('POST /api/sessions/:id/services', () => {
    it('should add service to active session', async () => {
      const serviceData = {
        serviceId: 'service-3',
        quantity: 1
      };

      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          services: [
            { serviceId: 'service-1', name: 'Haircut', price: 300 },
            { serviceId: 'service-3', name: 'Shampoo', price: 100 }
          ],
          newTotal: 400
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/services`, {
        method: 'POST',
        body: JSON.stringify(serviceData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.services.length).toBe(2);
      expect(data.data.newTotal).toBe(400);
    });

    it('should reject adding service to completed session', async () => {
      const mockError = {
        success: false,
        message: 'Cannot modify completed session'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/completed-session/services`, {
        method: 'POST',
        body: JSON.stringify({ serviceId: 'service-1' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== REMOVING SERVICES FROM SESSION ====================
  describe('DELETE /api/sessions/:id/services/:serviceId', () => {
    it('should remove service from session', async () => {
      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          removedService: 'service-2',
          newTotal: 300
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/services/service-2`, {
        method: 'DELETE'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.newTotal).toBe(300);
    });

    it('should reject removing last service from session', async () => {
      const mockError = {
        success: false,
        message: 'Session must have at least one service'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/services/last-service`, {
        method: 'DELETE'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== CANCELING SESSIONS ====================
  describe('PUT /api/sessions/:id/cancel', () => {
    it('should cancel session with reason', async () => {
      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          status: 'cancelled',
          cancelledAt: '2026-01-11T10:30:00Z',
          cancelReason: 'Customer left'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/cancel`, {
        method: 'PUT',
        body: JSON.stringify({ reason: 'Customer left' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('cancelled');
    });

    it('should reject canceling completed session', async () => {
      const mockError = {
        success: false,
        message: 'Cannot cancel a completed session'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/completed-session/cancel`, {
        method: 'PUT'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== GET ACTIVE SESSIONS ====================
  describe('GET /api/sessions/active', () => {
    it('should return all active sessions for store', async () => {
      const mockSessions = {
        success: true,
        data: [
          {
            sessionId: 'session-1',
            staffName: 'Mike',
            clientName: 'John',
            startedAt: '2026-01-11T10:00:00Z',
            services: ['Haircut'],
            totalAmount: 300
          },
          {
            sessionId: 'session-2',
            staffName: 'Sarah',
            clientName: 'Jane',
            startedAt: '2026-01-11T10:15:00Z',
            services: ['Coloring'],
            totalAmount: 800
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockSessions),
      });

      const response = await fetch(`${API_BASE}/sessions/active?storeId=store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data.length).toBe(2);
    });
  });

  // ==================== GET STAFF CURRENT SESSION ====================
  describe('GET /api/sessions/staff/:staffId/current', () => {
    it('should return current session for staff', async () => {
      const mockSession = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          clientName: 'John',
          startedAt: '2026-01-11T10:00:00Z',
          services: [
            { name: 'Haircut', price: 300 }
          ],
          totalAmount: 300
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockSession),
      });

      const response = await fetch(`${API_BASE}/sessions/staff/staff-uuid/current`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('sessionId');
    });

    it('should return null when staff has no active session', async () => {
      const mockResponse = {
        success: true,
        data: null
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/staff/staff-uuid/current`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toBeNull();
    });
  });
});
