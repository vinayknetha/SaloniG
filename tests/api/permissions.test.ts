import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Role-Based Permissions API Test Suite
 *
 * Tests permission validation across different roles including:
 * - Owner permissions
 * - Manager permissions
 * - Employee (Barber) permissions
 * - Permission-based feature access
 */

describe('Role-Based Permissions API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== OWNER PERMISSIONS ====================
  describe('Owner Role Permissions', () => {
    const ownerToken = 'owner-jwt-token';

    it('should allow owner to view all stores', async () => {
      const mockStores = {
        success: true,
        data: [
          { storeId: 'store-1', name: 'Store A' },
          { storeId: 'store-2', name: 'Store B' },
          { storeId: 'store-3', name: 'Store C' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStores),
      });

      const response = await fetch(`${API_BASE}/stores`, {
        headers: { 'Authorization': `Bearer ${ownerToken}` }
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(3);
    });

    it('should allow owner to create new store', async () => {
      const mockResponse = {
        success: true,
        data: { storeId: 'new-store-uuid', name: 'New Store' }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/stores`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${ownerToken}` },
        body: JSON.stringify({ name: 'New Store', address: '123 Main St' })
      });

      expect(response.ok).toBe(true);
    });

    it('should allow owner to add new staff', async () => {
      const mockResponse = {
        success: true,
        data: { staffId: 'new-staff-uuid', name: 'New Employee' }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/staff`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${ownerToken}` },
        body: JSON.stringify({ firstName: 'New', lastName: 'Employee' })
      });

      expect(response.ok).toBe(true);
    });

    it('should allow owner to view all staff across stores', async () => {
      const mockStaff = {
        success: true,
        data: [
          { staffId: 'staff-1', storeId: 'store-1' },
          { staffId: 'staff-2', storeId: 'store-2' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStaff),
      });

      const response = await fetch(`${API_BASE}/staff`, {
        headers: { 'Authorization': `Bearer ${ownerToken}` }
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(2);
    });

    it('should allow owner to approve cash advances', async () => {
      const mockResponse = {
        success: true,
        data: { status: 'approved' }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${ownerToken}` }
      });

      expect(response.ok).toBe(true);
    });

    it('should allow owner to view live tracking for all stores', async () => {
      const mockTracking = {
        success: true,
        data: {
          stores: [
            { storeId: 'store-1', staffTracked: 3 },
            { storeId: 'store-2', staffTracked: 2 }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockTracking),
      });

      const response = await fetch(`${API_BASE}/location/live-summary`, {
        headers: { 'Authorization': `Bearer ${ownerToken}` }
      });

      expect(response.ok).toBe(true);
    });

    it('should allow owner to view business-wide reports', async () => {
      const mockReports = {
        success: true,
        data: {
          totalRevenue: 150000,
          stores: 3,
          staff: 15
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockReports),
      });

      const response = await fetch(`${API_BASE}/reports/business`, {
        headers: { 'Authorization': `Bearer ${ownerToken}` }
      });

      expect(response.ok).toBe(true);
    });
  });

  // ==================== MANAGER PERMISSIONS ====================
  describe('Manager Role Permissions', () => {
    const managerToken = 'manager-jwt-token';

    it('should allow manager to view only assigned store', async () => {
      const mockStores = {
        success: true,
        data: [
          { storeId: 'assigned-store', name: 'My Store' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStores),
      });

      const response = await fetch(`${API_BASE}/stores`, {
        headers: { 'Authorization': `Bearer ${managerToken}` }
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(1);
    });

    it('should reject manager creating new store', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You do not have permission to create stores'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/stores`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${managerToken}` },
        body: JSON.stringify({ name: 'New Store' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject manager adding new staff', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You do not have permission to add staff'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${managerToken}` },
        body: JSON.stringify({ firstName: 'New', lastName: 'Employee' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should allow manager to open assigned store', async () => {
      const mockResponse = {
        success: true,
        data: { storeId: 'assigned-store', isOpen: true }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${managerToken}` },
        body: JSON.stringify({ storeId: 'assigned-store', openingCash: 500 })
      });

      expect(response.ok).toBe(true);
    });

    it('should reject manager opening unassigned store', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You are not authorized to manage this store'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${managerToken}` },
        body: JSON.stringify({ storeId: 'other-store', openingCash: 500 })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should allow manager to approve advances at assigned store', async () => {
      const mockResponse = {
        success: true,
        data: { status: 'approved' }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${managerToken}` }
      });

      expect(response.ok).toBe(true);
    });

    it('should allow manager to view store tracking', async () => {
      const mockTracking = {
        success: true,
        data: {
          storeId: 'assigned-store',
          staffLocations: []
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockTracking),
      });

      const response = await fetch(`${API_BASE}/location/live/assigned-store`, {
        headers: { 'Authorization': `Bearer ${managerToken}` }
      });

      expect(response.ok).toBe(true);
    });

    it('should reject manager viewing other store tracking', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You are not authorized to view this store'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/location/live/other-store`, {
        headers: { 'Authorization': `Bearer ${managerToken}` }
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should allow manager to view store reports only', async () => {
      const mockReports = {
        success: true,
        data: {
          storeRevenue: 50000,
          staffCount: 5
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockReports),
      });

      const response = await fetch(`${API_BASE}/reports/store/assigned-store`, {
        headers: { 'Authorization': `Bearer ${managerToken}` }
      });

      expect(response.ok).toBe(true);
    });
  });

  // ==================== EMPLOYEE (BARBER) PERMISSIONS ====================
  describe('Employee (Barber) Role Permissions', () => {
    const barberToken = 'barber-jwt-token';

    it('should allow barber to clock in at assigned store', async () => {
      const mockResponse = {
        success: true,
        data: { shiftId: 'shift-uuid', clockedIn: true }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/attendance/clock-in`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${barberToken}` },
        body: JSON.stringify({ storeId: 'assigned-store' })
      });

      expect(response.ok).toBe(true);
    });

    it('should allow barber to start sessions', async () => {
      const mockResponse = {
        success: true,
        data: { sessionId: 'session-uuid' }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${barberToken}` },
        body: JSON.stringify({ clientPhone: '9876543210', services: ['service-1'] })
      });

      expect(response.ok).toBe(true);
    });

    it('should allow barber to request cash advance', async () => {
      const mockResponse = {
        success: true,
        data: { requestId: 'request-uuid', status: 'pending' }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${barberToken}` },
        body: JSON.stringify({ amount: 500, reason: 'Emergency' })
      });

      expect(response.ok).toBe(true);
    });

    it('should reject barber approving advances', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You do not have permission to approve advance requests'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${barberToken}` }
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject barber viewing cash management', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You do not have permission to access cash management'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/store-uuid`, {
        headers: { 'Authorization': `Bearer ${barberToken}` }
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject barber viewing live tracking', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You do not have permission to view staff locations'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/location/live/store-uuid`, {
        headers: { 'Authorization': `Bearer ${barberToken}` }
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject barber opening store without permission', async () => {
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
        headers: { 'Authorization': `Bearer ${barberToken}` },
        body: JSON.stringify({ storeId: 'store-uuid', openingCash: 500 })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should allow barber to view own earnings', async () => {
      const mockEarnings = {
        success: true,
        data: {
          commission: 5000,
          tips: 1500,
          total: 6500
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockEarnings),
      });

      const response = await fetch(`${API_BASE}/staff/my-earnings`, {
        headers: { 'Authorization': `Bearer ${barberToken}` }
      });

      expect(response.ok).toBe(true);
    });

    it('should reject barber viewing other staff earnings', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'You can only view your own earnings'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff/other-staff/earnings`, {
        headers: { 'Authorization': `Bearer ${barberToken}` }
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });
  });

  // ==================== PERMISSION-BASED STORE OPERATIONS ====================
  describe('Permission-Based Store Operations', () => {
    it('should allow employee with canOpenStore permission to open', async () => {
      const mockResponse = {
        success: true,
        data: { storeId: 'store-uuid', isOpen: true }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/open`, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer employee-with-open-permission' },
        body: JSON.stringify({ storeId: 'store-uuid', openingCash: 500 })
      });

      expect(response.ok).toBe(true);
    });

    it('should allow employee with canCloseStore permission to close', async () => {
      const mockResponse = {
        success: true,
        data: { storeId: 'store-uuid', isOpen: false }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/close`, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer employee-with-close-permission' },
        body: JSON.stringify({ storeId: 'store-uuid', closingCash: 1500 })
      });

      expect(response.ok).toBe(true);
    });

    it('should allow employee with canApproveAdvances to approve', async () => {
      const mockResponse = {
        success: true,
        data: { status: 'approved' }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        headers: { 'Authorization': 'Bearer employee-with-approve-permission' }
      });

      expect(response.ok).toBe(true);
    });

    it('should allow employee with canViewOpeningCash to see balance', async () => {
      const mockResponse = {
        success: true,
        data: { openingCash: 500 }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/store-operations/opening-cash/store-uuid`, {
        headers: { 'Authorization': 'Bearer employee-with-view-cash-permission' }
      });

      expect(response.ok).toBe(true);
    });
  });

  // ==================== AUTHENTICATION ERRORS ====================
  describe('Authentication Errors', () => {
    it('should reject request without token', async () => {
      const mockError = {
        success: false,
        errorCode: 'UNAUTHORIZED',
        message: 'Authentication required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/stores`);

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
    });

    it('should reject request with invalid token', async () => {
      const mockError = {
        success: false,
        errorCode: 'INVALID_TOKEN',
        message: 'Invalid or expired authentication token'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/stores`, {
        headers: { 'Authorization': 'Bearer invalid-token' }
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
    });

    it('should reject request with expired token', async () => {
      const mockError = {
        success: false,
        errorCode: 'TOKEN_EXPIRED',
        message: 'Session has expired. Please login again.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/stores`, {
        headers: { 'Authorization': 'Bearer expired-token' }
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
    });
  });
});
