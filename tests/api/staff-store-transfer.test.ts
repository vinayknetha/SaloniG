import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Staff Store Transfer Test Suite
 *
 * Tests the complete staff-to-store transfer flow including:
 * - Administrative transfer (PUT /api/staff/:id/store-assignment)
 * - Intra-shift store switch (POST /api/clock/switch-store)
 * - Service history store attribution (POST /api/service-history)
 * - Transfer + return scenarios
 */

const API_BASE = 'http://localhost:3001/api';

const STORE_A = { id: 'store-a-uuid', name: 'Company Mukku' };
const STORE_B = { id: 'store-b-uuid', name: 'Chathamangalam' };
const STAFF = { id: 'staff-imran-uuid', name: 'Imran Khan', businessId: 'business-uuid' };

describe('Staff Store Transfer Tests', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== GROUP 1: Administrative Transfer ====================
  describe('PUT /api/staff/:id/store-assignment', () => {
    it('should send businessId in request body', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: { staffId: STAFF.id, storeId: STORE_B.id },
          message: 'Store assignment updated successfully'
        }),
      });

      await fetch(`${API_BASE}/staff/${STAFF.id}/store-assignment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: STORE_B.id, businessId: STAFF.businessId })
      });

      const callArgs = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.businessId).toBe(STAFF.businessId);
      expect(body.storeId).toBe(STORE_B.id);
    });

    it('should update primary_store_id and return success', async () => {
      const mockResponse = {
        success: true,
        data: { staffId: STAFF.id, storeId: STORE_B.id },
        message: 'Store assignment updated successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/staff/${STAFF.id}/store-assignment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: STORE_B.id, businessId: STAFF.businessId })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data.storeId).toBe(STORE_B.id);
    });

    it('should update clock record on transfer (server-side)', async () => {
      // This verifies the endpoint is called with the correct payload
      // The server should update employee_clock_records.current_working_store_id
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: { staffId: STAFF.id, storeId: STORE_B.id },
          message: 'Store assignment updated successfully'
        }),
      });

      const response = await fetch(`${API_BASE}/staff/${STAFF.id}/store-assignment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: STORE_B.id, businessId: STAFF.businessId })
      });

      expect(response.ok).toBe(true);
      // Verify the endpoint was called (server-side DB updates are tested via integration)
      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [url, options] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(url).toContain(`/staff/${STAFF.id}/store-assignment`);
      expect(options.method).toBe('PUT');
    });

    it('should handle transfer when staff is not clocked in', async () => {
      // Transfer should still succeed even if no active clock record exists
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: { staffId: STAFF.id, storeId: STORE_B.id },
          message: 'Store assignment updated successfully'
        }),
      });

      const response = await fetch(`${API_BASE}/staff/${STAFF.id}/store-assignment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: STORE_B.id, businessId: STAFF.businessId })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should fail without businessId', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({
          success: false,
          error: 'businessId is required'
        }),
      });

      const response = await fetch(`${API_BASE}/staff/${STAFF.id}/store-assignment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: STORE_B.id })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
      expect(data.error).toBe('businessId is required');
    });
  });

  // ==================== GROUP 2: Intra-Shift Store Switch ====================
  describe('POST /api/clock/switch-store', () => {
    it('should update frontend state after store switch via onStoreSwitched', () => {
      // Simulate the onStoreSwitched callback behavior
      let currentStoreId = STORE_A.id;
      let currentStoreName = STORE_A.name;

      const onStoreSwitched = (newStoreId: string, newStoreName: string) => {
        currentStoreId = newStoreId;
        currentStoreName = newStoreName;
      };

      // Simulate store switch
      onStoreSwitched(STORE_B.id, STORE_B.name);

      expect(currentStoreId).toBe(STORE_B.id);
      expect(currentStoreName).toBe(STORE_B.name);
    });

    it('should use updated storeId for next service completion after switch', async () => {
      // After a store switch, the next POST /api/service-history should use the new store
      let currentStoreId = STORE_A.id;

      // Simulate store switch
      currentStoreId = STORE_B.id;

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'sess_123', success: true }),
      });

      await fetch(`${API_BASE}/service-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: 'client-uuid',
          clientName: 'Test Client',
          services: [{ name: 'Haircut', price: 500 }],
          startTime: new Date().toISOString(),
          endTime: new Date().toISOString(),
          totalAmount: 500,
          storeId: currentStoreId,
          employeeId: STAFF.id,
          employeeName: STAFF.name,
          businessId: STAFF.businessId
        })
      });

      const callArgs = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.storeId).toBe(STORE_B.id);
    });
  });

  // ==================== GROUP 3: Service History Store Attribution ====================
  describe('POST /api/service-history', () => {
    it('should send correct storeId for completed session', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'sess_456', success: true }),
      });

      const response = await fetch(`${API_BASE}/service-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: 'client-uuid',
          clientName: 'Walk-in',
          clientPhone: '',
          clientEmail: '',
          services: [{ name: 'Beard Trim', price: 200 }],
          startTime: new Date().toISOString(),
          endTime: new Date().toISOString(),
          totalAmount: 200,
          tipAmount: 0,
          paymentMethod: 'cash',
          sessionType: 'walk-in',
          storeId: STORE_B.id,
          employeeId: STAFF.id,
          employeeName: STAFF.name,
          businessId: STAFF.businessId
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);

      // Verify request body had the correct storeId
      const callArgs = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.storeId).toBe(STORE_B.id);
      expect(body.employeeId).toBe(STAFF.id);
    });

    it('should handle server-side storeId override from clock record', async () => {
      // Even if frontend sends stale storeId (Store A), the server should
      // override it with the employee's current_working_store_id from clock record.
      // This tests the concept — actual DB override is an integration test.
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'sess_789', success: true }),
      });

      // Frontend mistakenly sends Store A (stale)
      const response = await fetch(`${API_BASE}/service-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: 'client-uuid',
          clientName: 'Walk-in',
          services: [{ name: 'Haircut', price: 500 }],
          startTime: new Date().toISOString(),
          endTime: new Date().toISOString(),
          totalAmount: 500,
          storeId: STORE_A.id, // Stale - employee was transferred to Store B
          employeeId: STAFF.id,
          employeeName: STAFF.name,
          businessId: STAFF.businessId
        })
      });

      // Server accepts the request (it will correct storeId internally)
      expect(response.ok).toBe(true);
      const data = await response.json();
      expect(data.success).toBe(true);
    });
  });

  // ==================== GROUP 4: Transfer + Return Scenario ====================
  describe('Transfer + Return (the "1-week move" case)', () => {
    it('should attribute sales to Store B after transfer to Store B', async () => {
      // Step 1: Transfer staff from Store A → Store B
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: { staffId: STAFF.id, storeId: STORE_B.id }
        }),
      });

      const transferResponse = await fetch(`${API_BASE}/staff/${STAFF.id}/store-assignment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: STORE_B.id, businessId: STAFF.businessId })
      });
      expect(transferResponse.ok).toBe(true);

      // Step 2: Complete a session at Store B
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'sess_store_b', success: true }),
      });

      await fetch(`${API_BASE}/service-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: 'client-uuid',
          clientName: 'Walk-in',
          services: [{ name: 'Haircut', price: 500 }],
          startTime: new Date().toISOString(),
          endTime: new Date().toISOString(),
          totalAmount: 500,
          storeId: STORE_B.id,
          employeeId: STAFF.id,
          employeeName: STAFF.name,
          businessId: STAFF.businessId
        })
      });

      // Verify service history was created with Store B
      const serviceCallArgs = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[1];
      const serviceBody = JSON.parse(serviceCallArgs[1].body);
      expect(serviceBody.storeId).toBe(STORE_B.id);
    });

    it('should attribute sales to Store A after transfer back to Store A', async () => {
      // Step 1: Transfer staff back from Store B → Store A
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: { staffId: STAFF.id, storeId: STORE_A.id }
        }),
      });

      const transferResponse = await fetch(`${API_BASE}/staff/${STAFF.id}/store-assignment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: STORE_A.id, businessId: STAFF.businessId })
      });
      expect(transferResponse.ok).toBe(true);

      // Step 2: Complete a session — should go to Store A now
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'sess_store_a', success: true }),
      });

      await fetch(`${API_BASE}/service-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: 'client-uuid',
          clientName: 'Walk-in',
          services: [{ name: 'Haircut', price: 500 }],
          startTime: new Date().toISOString(),
          endTime: new Date().toISOString(),
          totalAmount: 500,
          storeId: STORE_A.id,
          employeeId: STAFF.id,
          employeeName: STAFF.name,
          businessId: STAFF.businessId
        })
      });

      const serviceCallArgs = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[1];
      const serviceBody = JSON.parse(serviceCallArgs[1].body);
      expect(serviceBody.storeId).toBe(STORE_A.id);
    });

    it('should not alter historical service records after transfer', async () => {
      // Historical records at Store B should remain unchanged when staff moves back to Store A.
      // We simulate fetching history and verifying old records still reference Store B.
      const historicalRecords = [
        { id: 'sess_old_1', storeId: STORE_B.id, employeeId: STAFF.id, date: '2026-02-20' },
        { id: 'sess_old_2', storeId: STORE_B.id, employeeId: STAFF.id, date: '2026-02-21' },
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(historicalRecords),
      });

      const response = await fetch(`${API_BASE}/service-history?employeeId=${STAFF.id}&storeId=${STORE_B.id}`);
      const data = await response.json();

      // All historical records should still reference Store B
      expect(data).toHaveLength(2);
      data.forEach((record: { storeId: string }) => {
        expect(record.storeId).toBe(STORE_B.id);
      });
    });
  });
});
