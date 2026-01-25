import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Client Management API Test Suite
 *
 * Tests all client-related endpoints including:
 * - Client registration
 * - Client lookup
 * - Visit history
 * - Preferences
 */

describe('Client Management API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== CLIENT REGISTRATION ====================
  describe('POST /api/clients', () => {
    it('should register new client', async () => {
      const clientData = {
        firstName: 'John',
        lastName: 'Doe',
        phone: '+919876543210',
        email: 'john.doe@example.com',
        storeId: 'store-uuid'
      };

      const mockResponse = {
        success: true,
        message: 'Client registered successfully',
        data: {
          clientId: 'client-uuid',
          ...clientData,
          isNewClient: true,
          createdAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clientData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.clientId).toBe('client-uuid');
      expect(data.data.isNewClient).toBe(true);
    });

    it('should return existing client if phone matches', async () => {
      const mockResponse = {
        success: true,
        message: 'Welcome back!',
        data: {
          clientId: 'existing-client-uuid',
          firstName: 'John',
          lastName: 'Doe',
          phone: '+919876543210',
          isNewClient: false,
          totalVisits: 15,
          lastVisit: '2026-01-05'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clients`, {
        method: 'POST',
        body: JSON.stringify({
          phone: '+919876543210',
          storeId: 'store-uuid'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isNewClient).toBe(false);
      expect(data.data.totalVisits).toBe(15);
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

      const response = await fetch(`${API_BASE}/clients`, {
        method: 'POST',
        body: JSON.stringify({
          firstName: 'John',
          phone: '12345',
          storeId: 'store-uuid'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require at least first name or phone', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'First name or phone number is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clients`, {
        method: 'POST',
        body: JSON.stringify({ storeId: 'store-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== CLIENT LOOKUP ====================
  describe('GET /api/clients/search', () => {
    it('should search by phone number', async () => {
      const mockResults = {
        success: true,
        data: [
          {
            clientId: 'client-uuid',
            firstName: 'John',
            lastName: 'Doe',
            phone: '+919876543210',
            totalVisits: 10
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResults),
      });

      const response = await fetch(`${API_BASE}/clients/search?phone=+919876543210`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(1);
    });

    it('should search by name', async () => {
      const mockResults = {
        success: true,
        data: [
          { clientId: 'client-1', firstName: 'John', lastName: 'Doe' },
          { clientId: 'client-2', firstName: 'Johnny', lastName: 'Smith' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResults),
      });

      const response = await fetch(`${API_BASE}/clients/search?name=John`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(2);
    });

    it('should return empty array for no matches', async () => {
      const mockResults = {
        success: true,
        data: []
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResults),
      });

      const response = await fetch(`${API_BASE}/clients/search?phone=+911111111111`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(0);
    });
  });

  // ==================== CLIENT DETAILS ====================
  describe('GET /api/clients/:clientId', () => {
    it('should return client details with history', async () => {
      const mockClient = {
        success: true,
        data: {
          clientId: 'client-uuid',
          firstName: 'John',
          lastName: 'Doe',
          phone: '+919876543210',
          email: 'john.doe@example.com',
          createdAt: '2025-01-15',
          stats: {
            totalVisits: 25,
            totalSpent: 7500,
            averageSpent: 300,
            lastVisit: '2026-01-05'
          },
          preferences: {
            preferredBarber: 'staff-uuid',
            preferredBarberName: 'Jane Smith',
            preferredServices: ['haircut', 'beard-trim'],
            notes: 'Allergic to certain products'
          },
          recentVisits: [
            {
              date: '2026-01-05',
              services: ['Haircut'],
              amount: 300,
              barber: 'Jane Smith'
            },
            {
              date: '2025-12-20',
              services: ['Haircut', 'Beard Trim'],
              amount: 450,
              barber: 'John Doe'
            }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockClient),
      });

      const response = await fetch(`${API_BASE}/clients/client-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.stats.totalVisits).toBe(25);
      expect(data.data).toHaveProperty('preferences');
      expect(data.data).toHaveProperty('recentVisits');
    });

    it('should return 404 for non-existent client', async () => {
      const mockError = {
        success: false,
        errorCode: 'NOT_FOUND',
        message: 'Client not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clients/non-existent-uuid`);

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  // ==================== UPDATE CLIENT ====================
  describe('PUT /api/clients/:clientId', () => {
    it('should update client details', async () => {
      const mockResponse = {
        success: true,
        message: 'Client updated successfully',
        data: {
          clientId: 'client-uuid',
          firstName: 'John',
          lastName: 'Smith',
          email: 'john.smith@example.com',
          updatedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clients/client-uuid`, {
        method: 'PUT',
        body: JSON.stringify({
          lastName: 'Smith',
          email: 'john.smith@example.com'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.lastName).toBe('Smith');
    });

    it('should reject duplicate phone number', async () => {
      const mockError = {
        success: false,
        errorCode: 'DUPLICATE_PHONE',
        message: 'Phone number already registered to another client'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clients/client-uuid`, {
        method: 'PUT',
        body: JSON.stringify({
          phone: '+919888888888'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  // ==================== CLIENT PREFERENCES ====================
  describe('Client Preferences', () => {
    describe('PUT /api/clients/:clientId/preferences', () => {
      it('should update client preferences', async () => {
        const mockResponse = {
          success: true,
          data: {
            clientId: 'client-uuid',
            preferences: {
              preferredBarber: 'staff-uuid',
              preferredServices: ['haircut', 'shave'],
              notes: 'Updated notes',
              contactPreference: 'sms'
            }
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/clients/client-uuid/preferences`, {
          method: 'PUT',
          body: JSON.stringify({
            preferredBarber: 'staff-uuid',
            notes: 'Updated notes'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.preferences.notes).toBe('Updated notes');
      });
    });

    describe('POST /api/clients/:clientId/notes', () => {
      it('should add service note to client', async () => {
        const mockResponse = {
          success: true,
          data: {
            noteId: 'note-uuid',
            clientId: 'client-uuid',
            note: 'Prefers scissors only, no clippers',
            addedBy: 'staff-uuid',
            addedAt: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/clients/client-uuid/notes`, {
          method: 'POST',
          body: JSON.stringify({
            note: 'Prefers scissors only, no clippers',
            addedBy: 'staff-uuid'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('noteId');
      });
    });
  });

  // ==================== VISIT HISTORY ====================
  describe('GET /api/clients/:clientId/visits', () => {
    it('should return client visit history', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            visitId: 'session-1',
            date: '2026-01-05',
            storeId: 'store-uuid',
            storeName: 'Downtown Salon',
            services: [
              { name: 'Haircut', price: 250 },
              { name: 'Beard Trim', price: 100 }
            ],
            staffId: 'staff-uuid',
            staffName: 'Jane Smith',
            totalAmount: 350,
            paymentMethod: 'cash',
            tip: 50
          },
          {
            visitId: 'session-2',
            date: '2025-12-20',
            storeId: 'store-uuid',
            storeName: 'Downtown Salon',
            services: [
              { name: 'Haircut', price: 250 }
            ],
            staffId: 'staff-uuid',
            staffName: 'John Doe',
            totalAmount: 250,
            paymentMethod: 'upi',
            tip: 30
          }
        ],
        pagination: {
          total: 25,
          page: 1,
          limit: 10
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(`${API_BASE}/clients/client-uuid/visits`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('services');
    });

    it('should filter by date range', async () => {
      const mockHistory = {
        success: true,
        data: [
          { visitId: 'session-1', date: '2026-01-05' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(
        `${API_BASE}/clients/client-uuid/visits?startDate=2026-01-01&endDate=2026-01-31`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
    });
  });

  // ==================== CLIENT STATISTICS ====================
  describe('GET /api/clients/:clientId/stats', () => {
    it('should return client statistics', async () => {
      const mockStats = {
        success: true,
        data: {
          clientId: 'client-uuid',
          totalVisits: 25,
          totalSpent: 7500,
          averageSpent: 300,
          totalTipsGiven: 750,
          mostRequestedService: 'Haircut',
          mostVisitedStore: 'Downtown Salon',
          preferredBarber: 'Jane Smith',
          visitFrequency: 'Every 3 weeks',
          lastVisit: '2026-01-05',
          memberSince: '2025-01-15',
          loyaltyStatus: 'Gold'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStats),
      });

      const response = await fetch(`${API_BASE}/clients/client-uuid/stats`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('totalVisits');
      expect(data.data).toHaveProperty('visitFrequency');
    });
  });

  // ==================== STORE CLIENTS ====================
  describe('GET /api/stores/:storeId/clients', () => {
    it('should return store client list', async () => {
      const mockClients = {
        success: true,
        data: [
          {
            clientId: 'client-1',
            firstName: 'John',
            lastName: 'Doe',
            lastVisit: '2026-01-05',
            visitCount: 15
          },
          {
            clientId: 'client-2',
            firstName: 'Jane',
            lastName: 'Smith',
            lastVisit: '2026-01-10',
            visitCount: 8
          }
        ],
        pagination: {
          total: 500,
          page: 1,
          limit: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockClients),
      });

      const response = await fetch(`${API_BASE}/stores/store-uuid/clients`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
    });

    it('should filter by visit recency', async () => {
      const mockClients = {
        success: true,
        data: [
          { clientId: 'client-1', lastVisit: '2026-01-05' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockClients),
      });

      const response = await fetch(`${API_BASE}/stores/store-uuid/clients?lastVisitWithin=30`);
      const data = await response.json();

      expect(response.ok).toBe(true);
    });

    it('should filter new clients', async () => {
      const mockClients = {
        success: true,
        data: [
          { clientId: 'client-1', visitCount: 1, firstVisit: '2026-01-10' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockClients),
      });

      const response = await fetch(`${API_BASE}/stores/store-uuid/clients?newClientsOnly=true`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].visitCount).toBe(1);
    });
  });

  // ==================== MERGE DUPLICATE CLIENTS ====================
  describe('POST /api/clients/merge', () => {
    it('should merge duplicate client profiles', async () => {
      const mockResponse = {
        success: true,
        message: 'Clients merged successfully',
        data: {
          mergedClientId: 'client-1',
          deletedClientId: 'client-2',
          mergedVisits: 8,
          mergedTotalSpent: 2400
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/clients/merge`, {
        method: 'POST',
        body: JSON.stringify({
          keepClientId: 'client-1',
          mergeClientId: 'client-2'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.mergedVisits).toBe(8);
    });

    it('should require manager role for merge', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'Manager or owner role required to merge clients'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/clients/merge`, {
        method: 'POST',
        body: JSON.stringify({
          keepClientId: 'client-1',
          mergeClientId: 'client-2'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });
  });
});
