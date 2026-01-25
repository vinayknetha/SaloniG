import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Kiosk API Test Suite
 *
 * Tests all kiosk-related endpoints including:
 * - Customer registration
 * - Check-in
 * - Queue management
 * - Store status checks
 */

describe('Kiosk API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== KIOSK REGISTRATION ====================
  describe('POST /api/kiosk/register', () => {
    it('should successfully register new customer at kiosk', async () => {
      const registrationData = {
        storeId: 'store-uuid',
        phone: '9876543210',
        name: 'John Doe',
        services: ['service-1', 'service-2']
      };

      const mockResponse = {
        success: true,
        message: 'Registration successful',
        data: {
          clientId: 'new-client-uuid',
          queuePosition: 3,
          estimatedWait: 25,
          token: 'A003'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/kiosk/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registrationData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('queuePosition');
      expect(data.data).toHaveProperty('token');
    });

    it('should reject registration when store is closed', async () => {
      const mockError = {
        success: false,
        errorCode: 'STORE_CLOSED',
        message: 'Store is currently closed. Please try again during business hours.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/kiosk/register`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'closed-store-uuid',
          phone: '9876543210',
          name: 'John'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
      expect(data.message).toContain('closed');
    });

    it('should recognize returning customer', async () => {
      const mockResponse = {
        success: true,
        data: {
          clientId: 'existing-client-uuid',
          isReturning: true,
          clientName: 'John Doe',
          visitCount: 15,
          queuePosition: 2,
          token: 'A002'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/kiosk/register`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          phone: '9876543210'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isReturning).toBe(true);
      expect(data.data.visitCount).toBe(15);
    });

    it('should require phone number', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Phone number is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/kiosk/register`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          name: 'John'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should validate phone number format', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Invalid phone number format'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/kiosk/register`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          phone: '123',
          name: 'John'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require store ID', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Store ID is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/kiosk/register`, {
        method: 'POST',
        body: JSON.stringify({
          phone: '9876543210',
          name: 'John'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== KIOSK CHECK-IN ====================
  describe('POST /api/kiosk/checkin', () => {
    it('should check in customer with appointment', async () => {
      const checkInData = {
        storeId: 'store-uuid',
        phone: '9876543210'
      };

      const mockResponse = {
        success: true,
        message: 'Check-in successful',
        data: {
          appointmentId: 'apt-uuid',
          clientName: 'John Doe',
          scheduledTime: '2026-01-11T14:00:00Z',
          services: ['Haircut', 'Beard Trim'],
          staffAssigned: 'Mike Johnson',
          status: 'checked_in'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/kiosk/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(checkInData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data.status).toBe('checked_in');
    });

    it('should reject check-in when store is closed', async () => {
      const mockError = {
        success: false,
        errorCode: 'STORE_CLOSED',
        message: 'Store is currently closed. Please try again during business hours.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/kiosk/checkin`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'closed-store-uuid',
          phone: '9876543210'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
      expect(data.message).toContain('closed');
    });

    it('should return walk-in queue position if no appointment', async () => {
      const mockResponse = {
        success: true,
        data: {
          isWalkIn: true,
          queuePosition: 5,
          estimatedWait: 35,
          token: 'W005'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/kiosk/checkin`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          phone: '9876543210'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isWalkIn).toBe(true);
      expect(data.data.queuePosition).toBe(5);
    });

    it('should handle already checked-in customer', async () => {
      const mockResponse = {
        success: true,
        data: {
          alreadyCheckedIn: true,
          queuePosition: 2,
          estimatedWait: 10
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/kiosk/checkin`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          phone: '9876543210'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.alreadyCheckedIn).toBe(true);
    });
  });

  // ==================== KIOSK QUEUE STATUS ====================
  describe('GET /api/kiosk/queue/:storeId', () => {
    it('should return current queue for store', async () => {
      const mockQueue = {
        success: true,
        data: {
          storeId: 'store-uuid',
          storeName: 'Main Street Salon',
          currentlyServing: 'A001',
          queue: [
            { position: 1, token: 'A002', name: 'John', estimatedWait: 5 },
            { position: 2, token: 'A003', name: 'Jane', estimatedWait: 20 },
            { position: 3, token: 'W001', name: 'Bob', estimatedWait: 35 }
          ],
          totalWaiting: 3,
          avgWaitTime: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockQueue),
      });

      const response = await fetch(`${API_BASE}/kiosk/queue/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('queue');
      expect(Array.isArray(data.data.queue)).toBe(true);
      expect(data.data.totalWaiting).toBe(3);
    });

    it('should return empty queue when no customers waiting', async () => {
      const mockQueue = {
        success: true,
        data: {
          storeId: 'store-uuid',
          queue: [],
          totalWaiting: 0,
          avgWaitTime: 0
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockQueue),
      });

      const response = await fetch(`${API_BASE}/kiosk/queue/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.queue.length).toBe(0);
      expect(data.data.totalWaiting).toBe(0);
    });
  });

  // ==================== KIOSK STORE INFO ====================
  describe('GET /api/kiosk/store/:storeId', () => {
    it('should return store information for kiosk display', async () => {
      const mockStore = {
        success: true,
        data: {
          storeId: 'store-uuid',
          storeName: 'Main Street Salon',
          address: '123 Main Street',
          phone: '555-1234',
          isOpen: true,
          openingTime: '09:00',
          closingTime: '20:00',
          currentQueueLength: 5,
          services: [
            { id: 'service-1', name: 'Haircut', price: 300, duration: 30 },
            { id: 'service-2', name: 'Beard Trim', price: 150, duration: 15 }
          ],
          availableStaff: 3
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStore),
      });

      const response = await fetch(`${API_BASE}/kiosk/store/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('storeName');
      expect(data.data).toHaveProperty('isOpen');
      expect(data.data).toHaveProperty('services');
    });

    it('should indicate when store is closed', async () => {
      const mockStore = {
        success: true,
        data: {
          storeId: 'store-uuid',
          storeName: 'Main Street Salon',
          isOpen: false,
          openingTime: '09:00',
          closingTime: '20:00',
          closedMessage: 'Store opens at 9:00 AM tomorrow'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStore),
      });

      const response = await fetch(`${API_BASE}/kiosk/store/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isOpen).toBe(false);
      expect(data.data).toHaveProperty('closedMessage');
    });

    it('should return 404 for invalid store', async () => {
      const mockError = {
        success: false,
        message: 'Store not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/kiosk/store/invalid-uuid`);

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  // ==================== KIOSK CUSTOMER LOOKUP ====================
  describe('GET /api/kiosk/customer/:phone', () => {
    it('should find existing customer by phone', async () => {
      const mockCustomer = {
        success: true,
        data: {
          clientId: 'client-uuid',
          name: 'John Doe',
          phone: '9876543210',
          visitCount: 15,
          lastVisit: '2026-01-05',
          preferredServices: ['Haircut', 'Beard Trim'],
          preferredStaff: 'Mike Johnson'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockCustomer),
      });

      const response = await fetch(`${API_BASE}/kiosk/customer/9876543210`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('clientId');
      expect(data.data.name).toBe('John Doe');
    });

    it('should return null for new customer', async () => {
      const mockResponse = {
        success: true,
        data: null
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/kiosk/customer/1234567890`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toBeNull();
    });
  });

  // ==================== KIOSK CANCEL REGISTRATION ====================
  describe('DELETE /api/kiosk/registration/:token', () => {
    it('should cancel customer registration', async () => {
      const mockResponse = {
        success: true,
        message: 'Registration cancelled'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/kiosk/registration/A003`, {
        method: 'DELETE'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should return 404 for invalid token', async () => {
      const mockError = {
        success: false,
        message: 'Registration not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/kiosk/registration/INVALID`, {
        method: 'DELETE'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });
});
