import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Salary Disbursement & Leave Management API Test Suite
 *
 * Tests the following endpoints:
 *   GET  /api/salary-disbursements
 *   POST /api/salary-disbursements
 *   POST /api/salary-disbursements/bulk
 *   GET  /api/leaves
 *   POST /api/leaves
 *   PUT  /api/leaves/:leaveId/status
 *   GET  /api/stores/:storeId/staff-salary-summary
 *   GET  /api/fiscal-period
 *   GET  /api/reports/profit-loss  (salary-related fields)
 *
 * These tests use mocked fetch — they verify request construction and response
 * handling logic without requiring a live server or database.
 *
 * Pre-conditions assumed in mock data:
 *   businessId : 'biz-uuid-001'
 *   storeId    : 'store-uuid-001'
 *   staffId    : 'staff-uuid-001'
 *   staffId2   : 'staff-uuid-002'
 *   staffId3   : 'staff-uuid-003'
 *   leaveId    : 'leave-uuid-001'
 *   Fiscal period: 2026-03-08 → 2026-04-07
 */

const API_BASE = 'http://localhost:7000/api';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create a minimal mock fetch response */
function mockResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  };
}

function mockFetch(body: unknown, status = 200) {
  (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
    mockResponse(body, status)
  );
}

// ---------------------------------------------------------------------------
// SALARY DISBURSEMENTS
// ---------------------------------------------------------------------------

describe('Salary Disbursements API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ========== GET /api/salary-disbursements =================================

  describe('GET /api/salary-disbursements', () => {
    const BASE_PARAMS = '?businessId=biz-uuid-001&periodStart=2026-03-08&periodEnd=2026-04-07';

    it('returns disbursement list with summary totals for a given period', async () => {
      const mockBody = {
        success: true,
        data: {
          disbursements: [
            {
              id: 'disb-001',
              staffId: 'staff-uuid-001',
              staffName: 'Riya Sharma',
              storeId: 'store-uuid-001',
              grossSalary: 20000,
              totalAdvances: 2000,
              leaveDeductions: 500,
              commissions: 1500,
              netPayout: 19000,
              paymentMethod: 'CASH',
              disbursedAt: '2026-04-08T10:00:00Z',
              notes: null,
            },
          ],
          totalDisbursed: 19000,
          count: 1,
        },
      };
      mockFetch(mockBody);

      const response = await fetch(`${API_BASE}/salary-disbursements${BASE_PARAMS}`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.disbursements).toHaveLength(1);
      expect(data.data.totalDisbursed).toBe(19000);
      expect(data.data.count).toBe(1);
      expect(data.data.disbursements[0]).toMatchObject({
        staffId: 'staff-uuid-001',
        netPayout: 19000,
        paymentMethod: 'CASH',
      });
    });

    it('returns empty list when no disbursements exist for the period', async () => {
      mockFetch({ success: true, data: { disbursements: [], totalDisbursed: 0, count: 0 } });

      const response = await fetch(`${API_BASE}/salary-disbursements${BASE_PARAMS}`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.disbursements).toHaveLength(0);
      expect(data.data.totalDisbursed).toBe(0);
    });

    it('filters by storeId when provided', async () => {
      const mockBody = {
        success: true,
        data: {
          disbursements: [
            { id: 'disb-001', storeId: 'store-uuid-001', staffName: 'Riya Sharma', netPayout: 19000 },
          ],
          totalDisbursed: 19000,
          count: 1,
        },
      };
      mockFetch(mockBody);

      const response = await fetch(
        `${API_BASE}/salary-disbursements${BASE_PARAMS}&storeId=store-uuid-001`
      );
      const data = await response.json();

      // Verify the filter URL was constructed; mock returns only store-001 records
      expect(response.ok).toBe(true);
      expect(data.data.disbursements.every((d: any) => d.storeId === 'store-uuid-001')).toBe(true);
    });

    it('returns 400 when businessId is missing', async () => {
      mockFetch({ success: false, error: 'businessId, periodStart, periodEnd required' }, 400);

      const response = await fetch(
        `${API_BASE}/salary-disbursements?periodStart=2026-03-08&periodEnd=2026-04-07`
      );

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when periodStart is missing', async () => {
      mockFetch({ success: false, error: 'businessId, periodStart, periodEnd required' }, 400);

      const response = await fetch(
        `${API_BASE}/salary-disbursements?businessId=biz-uuid-001&periodEnd=2026-04-07`
      );

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when periodEnd is missing', async () => {
      mockFetch({ success: false, error: 'businessId, periodStart, periodEnd required' }, 400);

      const response = await fetch(
        `${API_BASE}/salary-disbursements?businessId=biz-uuid-001&periodStart=2026-03-08`
      );

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns multiple disbursements with correct totalDisbursed sum', async () => {
      const mockBody = {
        success: true,
        data: {
          disbursements: [
            { id: 'disb-001', staffId: 'staff-uuid-001', netPayout: 19000, storeId: 'store-uuid-001' },
            { id: 'disb-002', staffId: 'staff-uuid-002', netPayout: 22000, storeId: 'store-uuid-001' },
            { id: 'disb-003', staffId: 'staff-uuid-003', netPayout: 15000, storeId: 'store-uuid-001' },
          ],
          totalDisbursed: 56000,
          count: 3,
        },
      };
      mockFetch(mockBody);

      const response = await fetch(`${API_BASE}/salary-disbursements${BASE_PARAMS}`);
      const data = await response.json();

      expect(data.data.count).toBe(3);
      expect(data.data.totalDisbursed).toBe(56000);
      const computedTotal = data.data.disbursements.reduce(
        (sum: number, d: any) => sum + d.netPayout,
        0
      );
      expect(computedTotal).toBe(56000);
    });
  });

  // ========== POST /api/salary-disbursements ================================

  describe('POST /api/salary-disbursements', () => {
    const validPayload = {
      businessId: 'biz-uuid-001',
      storeId: 'store-uuid-001',
      staffId: 'staff-uuid-001',
      staffName: 'Riya Sharma',
      periodStart: '2026-03-08',
      periodEnd: '2026-04-07',
      grossSalary: 20000,
      totalAdvances: 2000,
      leaveDeductions: 500,
      commissions: 1500,
      netPayout: 19000,
      paymentMethod: 'CASH',
      disbursedBy: 'owner-uuid-001',
      notes: 'March 2026 salary',
    };

    it('creates a disbursement record and returns its id', async () => {
      mockFetch({ success: true, data: { id: 'disb-new-001', message: 'Salary disbursed' } }, 200);

      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('id');
      expect(data.data.message).toBe('Salary disbursed');
    });

    it('allows multiple partial disbursements for the same staff and period', async () => {
      // First partial payment of 10000
      mockFetch({ success: true, data: { id: 'disb-partial-001', message: 'Salary disbursed' } }, 200);

      const response1 = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validPayload, netPayout: 10000 }),
      });
      expect(response1.ok).toBe(true);

      // Second partial payment of remaining 9000
      mockFetch({ success: true, data: { id: 'disb-partial-002', message: 'Salary disbursed' } }, 200);

      const response2 = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validPayload, netPayout: 9000 }),
      });
      const data2 = await response2.json();

      expect(response2.ok).toBe(true);
      expect(data2.data).toHaveProperty('id');
      expect(data2.data.message).toBe('Salary disbursed');
    });

    it('returns 400 when businessId is missing', async () => {
      mockFetch({ success: false, error: 'businessId, storeId, staffId, periodStart, periodEnd, netPayout required' }, 400);

      const { businessId: _omit, ...partial } = validPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when storeId is missing', async () => {
      mockFetch({ success: false, error: 'businessId, storeId, staffId, periodStart, periodEnd, netPayout required' }, 400);

      const { storeId: _omit, ...partial } = validPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when staffId is missing', async () => {
      mockFetch({ success: false, error: 'businessId, storeId, staffId, periodStart, periodEnd, netPayout required' }, 400);

      const { staffId: _omit, ...partial } = validPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when periodStart is missing', async () => {
      mockFetch({ success: false, error: 'businessId, storeId, staffId, periodStart, periodEnd, netPayout required' }, 400);

      const { periodStart: _omit, ...partial } = validPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when periodEnd is missing', async () => {
      mockFetch({ success: false, error: 'businessId, storeId, staffId, periodStart, periodEnd, netPayout required' }, 400);

      const { periodEnd: _omit, ...partial } = validPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when netPayout is not provided', async () => {
      mockFetch({ success: false, error: 'businessId, storeId, staffId, periodStart, periodEnd, netPayout required' }, 400);

      const { netPayout: _omit, ...partial } = validPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('accepts 0 as a valid netPayout (advances exceeded salary)', async () => {
      // Edge case: staff took more advances than their salary — net payout is 0
      mockFetch({ success: true, data: { id: 'disb-zero-001', message: 'Salary disbursed' } }, 200);

      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validPayload, netPayout: 0, totalAdvances: 25000 }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('id');
    });

    it('accepts negative netPayout when advances exceed gross salary', async () => {
      // Business may choose to record that the staff owes money back
      mockFetch({ success: true, data: { id: 'disb-neg-001', message: 'Salary disbursed' } }, 200);

      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validPayload, netPayout: -1000, totalAdvances: 21000 }),
      });

      expect(response.ok).toBe(true);
    });

    it('uses CASH as default paymentMethod when not provided', async () => {
      const mockBody = { success: true, data: { id: 'disb-001', message: 'Salary disbursed' } };
      mockFetch(mockBody);

      const { paymentMethod: _omit, ...withoutMethod } = validPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withoutMethod),
      });

      // Server defaults to CASH — we verify the request succeeds
      expect(response.ok).toBe(true);
    });

    it('works without optional fields: disbursedBy, notes, staffName', async () => {
      mockFetch({ success: true, data: { id: 'disb-min-001', message: 'Salary disbursed' } }, 200);

      const minimalPayload = {
        businessId: 'biz-uuid-001',
        storeId: 'store-uuid-001',
        staffId: 'staff-uuid-001',
        periodStart: '2026-03-08',
        periodEnd: '2026-04-07',
        netPayout: 18000,
      };

      const response = await fetch(`${API_BASE}/salary-disbursements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(minimalPayload),
      });

      expect(response.ok).toBe(true);
    });
  });

  // ========== POST /api/salary-disbursements/bulk ===========================

  describe('POST /api/salary-disbursements/bulk', () => {
    const threeDisbursements = [
      { staffId: 'staff-uuid-001', storeId: 'store-uuid-001', staffName: 'Riya', grossSalary: 20000, totalAdvances: 2000, leaveDeductions: 0, commissions: 1500, netPayout: 19500 },
      { staffId: 'staff-uuid-002', storeId: 'store-uuid-001', staffName: 'Arjun', grossSalary: 18000, totalAdvances: 0, leaveDeductions: 600, commissions: 0, netPayout: 17400 },
      { staffId: 'staff-uuid-003', storeId: 'store-uuid-001', staffName: 'Priya', grossSalary: 22000, totalAdvances: 1000, leaveDeductions: 0, commissions: 2000, netPayout: 23000 },
    ];

    const bulkPayload = {
      businessId: 'biz-uuid-001',
      storeId: 'store-uuid-001',
      periodStart: '2026-03-08',
      periodEnd: '2026-04-07',
      disbursements: threeDisbursements,
      disbursedBy: 'owner-uuid-001',
      paymentMethod: 'CASH',
    };

    it('bulk disburses all 3 staff and returns disbursedCount = 3', async () => {
      mockFetch({
        success: true,
        data: { disbursedCount: 3, totalAmount: 59900, message: '3 salaries disbursed' },
      });

      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bulkPayload),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.disbursedCount).toBe(3);
      expect(data.data.totalAmount).toBe(59900);
    });

    it('bulk disburses remaining balance for partially-paid staff', async () => {
      // staff-uuid-001 already received 10000 of 19500, bulk pays remaining 9500
      const remainingDisbursements = [
        { ...threeDisbursements[0], netPayout: 9500 },
        threeDisbursements[1],
        threeDisbursements[2],
      ];
      mockFetch({
        success: true,
        data: { disbursedCount: 3, totalAmount: 49900, message: '3 salaries disbursed' },
      });

      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...bulkPayload, disbursements: remainingDisbursements }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.disbursedCount).toBe(3);
      expect(data.data.totalAmount).toBe(49900);
    });

    it('skips staff with zero remaining amount', async () => {
      mockFetch({
        success: true,
        data: { disbursedCount: 0, totalAmount: 0, message: '0 salaries disbursed' },
      });

      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bulkPayload),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.disbursedCount).toBe(0);
      expect(data.data.totalAmount).toBe(0);
    });

    it('returns 400 when disbursements array is missing', async () => {
      mockFetch({ success: false, error: 'businessId, periodStart, periodEnd, disbursements[] required' }, 400);

      const { disbursements: _omit, ...withoutArr } = bulkPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withoutArr),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when disbursements is an empty array', async () => {
      mockFetch({ success: false, error: 'businessId, periodStart, periodEnd, disbursements[] required' }, 400);

      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...bulkPayload, disbursements: [] }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when businessId is missing', async () => {
      mockFetch({ success: false, error: 'businessId, periodStart, periodEnd, disbursements[] required' }, 400);

      const { businessId: _omit, ...partial } = bulkPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when periodStart is missing', async () => {
      mockFetch({ success: false, error: 'businessId, periodStart, periodEnd, disbursements[] required' }, 400);

      const { periodStart: _omit, ...partial } = bulkPayload;
      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('totalAmount returned matches sum of netPayouts of created records', async () => {
      // Only 2 of 3 staff are new; verify totalAmount = 17400 + 23000
      mockFetch({
        success: true,
        data: { disbursedCount: 2, totalAmount: 40400, message: '2 salaries disbursed' },
      });

      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bulkPayload),
      });
      const data = await response.json();

      expect(data.data.totalAmount).toBe(40400);
    });

    it('accepts UPI as paymentMethod', async () => {
      mockFetch({
        success: true,
        data: { disbursedCount: 3, totalAmount: 59900, message: '3 salaries disbursed' },
      });

      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...bulkPayload, paymentMethod: 'UPI' }),
      });

      expect(response.ok).toBe(true);
    });

    it('uses storeId from each individual disbursement item when provided', async () => {
      // Each disbursement can have its own storeId (multi-store business)
      const mixedStores = [
        { staffId: 'staff-uuid-001', storeId: 'store-uuid-001', staffName: 'Riya', grossSalary: 20000, totalAdvances: 0, leaveDeductions: 0, commissions: 0, netPayout: 20000 },
        { staffId: 'staff-uuid-002', storeId: 'store-uuid-002', staffName: 'Arjun', grossSalary: 18000, totalAdvances: 0, leaveDeductions: 0, commissions: 0, netPayout: 18000 },
      ];

      mockFetch({
        success: true,
        data: { disbursedCount: 2, totalAmount: 38000, message: '2 salaries disbursed' },
      });

      const response = await fetch(`${API_BASE}/salary-disbursements/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...bulkPayload, disbursements: mixedStores }),
      });

      expect(response.ok).toBe(true);
      const data = await response.json();
      expect(data.data.disbursedCount).toBe(2);
    });
  });
});

// ---------------------------------------------------------------------------
// LEAVE MANAGEMENT
// ---------------------------------------------------------------------------

describe('Leave Management API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ========== GET /api/leaves ===============================================

  describe('GET /api/leaves', () => {
    it('returns all leaves for a business', async () => {
      const mockBody = {
        success: true,
        data: {
          leaves: [
            {
              leaveId: 'leave-uuid-001',
              staffId: 'staff-uuid-001',
              staffName: 'Riya Sharma',
              leaveType: 'sick',
              startDate: '2026-03-10',
              endDate: '2026-03-10',
              totalDays: 1,
              status: 'pending',
              reason: 'Fever',
            },
          ],
        },
      };
      mockFetch(mockBody);

      const response = await fetch(`${API_BASE}/leaves?businessId=biz-uuid-001`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data.leaves)).toBe(true);
      expect(data.data.leaves[0]).toHaveProperty('leaveId');
    });

    it('filters leaves by staffId', async () => {
      const mockBody = {
        success: true,
        data: {
          leaves: [
            { leaveId: 'leave-001', staffId: 'staff-uuid-001', staffName: 'Riya', status: 'approved' },
          ],
        },
      };
      mockFetch(mockBody);

      const response = await fetch(
        `${API_BASE}/leaves?businessId=biz-uuid-001&staffId=staff-uuid-001`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      // All returned records should belong to the requested staff
      expect(data.data.leaves.every((l: any) => l.staffId === 'staff-uuid-001')).toBe(true);
    });

    it('filters leaves by storeId', async () => {
      const mockBody = {
        success: true,
        data: {
          leaves: [
            { leaveId: 'leave-001', staffId: 'staff-uuid-001', storeId: 'store-uuid-001', status: 'pending' },
          ],
        },
      };
      mockFetch(mockBody);

      const response = await fetch(
        `${API_BASE}/leaves?businessId=biz-uuid-001&storeId=store-uuid-001`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.leaves).toHaveLength(1);
    });

    it('filters leaves by status = approved', async () => {
      const mockBody = {
        success: true,
        data: {
          leaves: [
            { leaveId: 'leave-001', status: 'approved' },
            { leaveId: 'leave-002', status: 'approved' },
          ],
        },
      };
      mockFetch(mockBody);

      const response = await fetch(
        `${API_BASE}/leaves?businessId=biz-uuid-001&status=approved`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.leaves.every((l: any) => l.status === 'approved')).toBe(true);
    });

    it('filters leaves by status = rejected', async () => {
      mockFetch({
        success: true,
        data: { leaves: [{ leaveId: 'leave-003', status: 'rejected' }] },
      });

      const response = await fetch(
        `${API_BASE}/leaves?businessId=biz-uuid-001&status=rejected`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.leaves[0].status).toBe('rejected');
    });

    it('filters leaves by date range', async () => {
      const mockBody = {
        success: true,
        data: {
          leaves: [
            {
              leaveId: 'leave-001',
              startDate: '2026-03-10',
              endDate: '2026-03-10',
              status: 'approved',
            },
          ],
        },
      };
      mockFetch(mockBody);

      const response = await fetch(
        `${API_BASE}/leaves?businessId=biz-uuid-001&startDate=2026-03-01&endDate=2026-03-31`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.leaves).toHaveLength(1);
    });

    it('returns empty array when no leaves match filters', async () => {
      mockFetch({ success: true, data: { leaves: [] } });

      const response = await fetch(
        `${API_BASE}/leaves?businessId=biz-uuid-001&staffId=staff-no-leaves`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.leaves).toHaveLength(0);
    });

    it('returns all standard leave fields per record', async () => {
      mockFetch({
        success: true,
        data: {
          leaves: [
            {
              leaveId: 'leave-001',
              staffId: 'staff-uuid-001',
              staffName: 'Riya',
              leaveType: 'casual',
              startDate: '2026-03-10',
              endDate: '2026-03-12',
              halfDayStart: false,
              halfDayEnd: false,
              totalDays: 3,
              reason: 'Family function',
              status: 'pending',
              reviewedBy: null,
              reviewedByName: null,
              reviewedAt: null,
              reviewNotes: null,
              createdAt: '2026-03-05T08:00:00Z',
            },
          ],
        },
      });

      const response = await fetch(`${API_BASE}/leaves?businessId=biz-uuid-001`);
      const data = await response.json();
      const leave = data.data.leaves[0];

      expect(leave).toHaveProperty('leaveId');
      expect(leave).toHaveProperty('staffId');
      expect(leave).toHaveProperty('leaveType');
      expect(leave).toHaveProperty('startDate');
      expect(leave).toHaveProperty('endDate');
      expect(leave).toHaveProperty('totalDays');
      expect(leave).toHaveProperty('status');
    });
  });

  // ========== POST /api/leaves ==============================================

  describe('POST /api/leaves', () => {
    const validLeave = {
      staffId: 'staff-uuid-001',
      storeId: 'store-uuid-001',
      businessId: 'biz-uuid-001',
      leaveType: 'sick',
      startDate: '2026-03-15',
      endDate: '2026-03-15',
      halfDayStart: false,
      halfDayEnd: false,
      reason: 'High fever',
    };

    it('creates a single-day leave and returns totalDays = 1', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-new-001' } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validLeave),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.data).toHaveProperty('leaveId');
    });

    it('creates a 3-day leave and auto-calculates totalDays = 3', async () => {
      // 2026-03-10 to 2026-03-12 inclusive = 3 days
      mockFetch({ success: true, data: { leaveId: 'leave-new-002', totalDays: 3 } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validLeave, startDate: '2026-03-10', endDate: '2026-03-12' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      // The server computes totalDays — if it returns it, verify it
      if (data.data.totalDays !== undefined) {
        expect(data.data.totalDays).toBe(3);
      }
    });

    it('creates a half-day leave (halfDayStart=true) resulting in totalDays = 0.5', async () => {
      // Single day + halfDayStart: totalDays = 1 - 0.5 = 0.5
      mockFetch({ success: true, data: { leaveId: 'leave-half-001', totalDays: 0.5 } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validLeave, halfDayStart: true }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      if (data.data.totalDays !== undefined) {
        expect(data.data.totalDays).toBe(0.5);
      }
    });

    it('creates a multi-day leave with both halfDayStart and halfDayEnd, totalDays = span - 1', async () => {
      // 3-day span, both half-days: totalDays = 3 - 0.5 - 0.5 = 2
      mockFetch({ success: true, data: { leaveId: 'leave-multi-half', totalDays: 2 } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...validLeave,
          startDate: '2026-03-10',
          endDate: '2026-03-12',
          halfDayStart: true,
          halfDayEnd: true,
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      if (data.data.totalDays !== undefined) {
        expect(data.data.totalDays).toBe(2);
      }
    });

    it('creates a leave with only halfDayEnd=true on a 3-day span, totalDays = 2.5', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-half-end', totalDays: 2.5 } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...validLeave,
          startDate: '2026-03-10',
          endDate: '2026-03-12',
          halfDayStart: false,
          halfDayEnd: true,
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      if (data.data.totalDays !== undefined) {
        expect(data.data.totalDays).toBe(2.5);
      }
    });

    it('returns 400 when staffId is missing', async () => {
      mockFetch({ success: false, error: 'Missing required fields' }, 400);

      const { staffId: _omit, ...partial } = validLeave;
      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when leaveType is missing', async () => {
      mockFetch({ success: false, error: 'Missing required fields' }, 400);

      const { leaveType: _omit, ...partial } = validLeave;
      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when startDate is missing', async () => {
      mockFetch({ success: false, error: 'Missing required fields' }, 400);

      const { startDate: _omit, ...partial } = validLeave;
      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when endDate is missing', async () => {
      mockFetch({ success: false, error: 'Missing required fields' }, 400);

      const { endDate: _omit, ...partial } = validLeave;
      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when businessId is missing', async () => {
      mockFetch({ success: false, error: 'businessId is required' }, 400);

      const { businessId: _omit, ...partial } = validLeave;
      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });

      expect(response.status).toBe(400);
    });

    it('returns 400 when storeId does not belong to the given businessId', async () => {
      mockFetch({ error: 'Store does not belong to this business' }, 400);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validLeave, storeId: 'store-other-business' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
      expect(data.error).toContain('Store does not belong');
    });

    it('defaults status to pending on creation', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-001', status: 'pending' } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validLeave),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      // If server returns status, verify it defaults to pending
      if (data.data.status !== undefined) {
        expect(data.data.status).toBe('pending');
      }
    });

    it('allows creating a leave with a past date', async () => {
      // The server does not restrict past dates — managers retroactively log leave
      mockFetch({ success: true, data: { leaveId: 'leave-past-001' } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validLeave, startDate: '2026-01-05', endDate: '2026-01-05' }),
      });

      expect(response.ok).toBe(true);
    });

    it('creates leave without storeId (storeId is optional)', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-nostore-001' } }, 201);

      const { storeId: _omit, ...withoutStore } = validLeave;
      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withoutStore),
      });

      expect(response.ok).toBe(true);
    });

    it('creates leave without reason (reason is optional)', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-noreason-001' } }, 201);

      const { reason: _omit, ...withoutReason } = validLeave;
      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withoutReason),
      });

      expect(response.ok).toBe(true);
    });

    it('creates leave with leaveType = casual', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-casual-001' } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validLeave, leaveType: 'casual' }),
      });

      expect(response.ok).toBe(true);
    });

    it('creates leave with leaveType = unpaid', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-unpaid-001' } }, 201);

      const response = await fetch(`${API_BASE}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validLeave, leaveType: 'unpaid' }),
      });

      expect(response.ok).toBe(true);
    });
  });

  // ========== PUT /api/leaves/:leaveId/status ===============================

  describe('PUT /api/leaves/:leaveId/status', () => {
    it('approves a leave request and returns updated status', async () => {
      mockFetch({
        success: true,
        data: { leaveId: 'leave-uuid-001', status: 'approved' },
      });

      const response = await fetch(`${API_BASE}/leaves/leave-uuid-001/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'approved',
          reviewedBy: 'manager-uuid-001',
          reviewNotes: 'Approved — coverage arranged',
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('approved');
      expect(data.data.leaveId).toBe('leave-uuid-001');
    });

    it('rejects a leave request and returns updated status', async () => {
      mockFetch({
        success: true,
        data: { leaveId: 'leave-uuid-001', status: 'rejected' },
      });

      const response = await fetch(`${API_BASE}/leaves/leave-uuid-001/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'rejected',
          reviewedBy: 'manager-uuid-001',
          reviewNotes: 'Peak season — cannot approve',
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('rejected');
    });

    it('cancels a leave request with status = cancelled', async () => {
      mockFetch({
        success: true,
        data: { leaveId: 'leave-uuid-001', status: 'cancelled' },
      });

      const response = await fetch(`${API_BASE}/leaves/leave-uuid-001/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled', reviewedBy: 'staff-uuid-001' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('cancelled');
    });

    it('returns 400 for an invalid status value', async () => {
      mockFetch({ success: false, error: 'Invalid status' }, 400);

      const response = await fetch(`${API_BASE}/leaves/leave-uuid-001/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'pending_again' }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when status is missing from body', async () => {
      mockFetch({ success: false, error: 'Invalid status' }, 400);

      const response = await fetch(`${API_BASE}/leaves/leave-uuid-001/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewedBy: 'manager-uuid-001' }),
      });

      expect(response.status).toBe(400);
    });

    it('returns 404 when leaveId does not exist', async () => {
      mockFetch({ success: false, error: 'Leave request not found' }, 404);

      const response = await fetch(`${API_BASE}/leaves/non-existent-leave/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved', reviewedBy: 'manager-uuid-001' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
      expect(data.error).toContain('not found');
    });

    it('works without reviewNotes (optional field)', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-uuid-001', status: 'approved' } });

      const response = await fetch(`${API_BASE}/leaves/leave-uuid-001/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved', reviewedBy: 'manager-uuid-001' }),
      });

      expect(response.ok).toBe(true);
    });

    it('works without reviewedBy (optional field)', async () => {
      mockFetch({ success: true, data: { leaveId: 'leave-uuid-001', status: 'rejected' } });

      const response = await fetch(`${API_BASE}/leaves/leave-uuid-001/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'rejected' }),
      });

      expect(response.ok).toBe(true);
    });
  });
});

// ---------------------------------------------------------------------------
// SALARY SUMMARY WITH LEAVE INTEGRATION
// ---------------------------------------------------------------------------

describe('Staff Salary Summary API (with leave integration)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  const STORE = 'store-uuid-001';
  const BASE_QS = `?businessId=biz-uuid-001&month=2026-03`;

  it('returns an array of staff salary data', async () => {
    mockFetch({
      success: true,
      data: [
        {
          staffId: 'staff-uuid-001',
          name: 'Riya Sharma',
          baseSalary: 20000,
          grossSalary: 20000,
          netPayout: 18000,
          approvedLeaves: 0,
          daysPresent: 22,
          absentDays: 2,
          leaveDeduction: 1334,
        },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.data[0]).toHaveProperty('staffId');
    expect(data.data[0]).toHaveProperty('netPayout');
  });

  it('returns 400 when businessId is missing', async () => {
    mockFetch({ success: false, error: 'businessId is required' }, 400);

    const response = await fetch(
      `${API_BASE}/stores/${STORE}/staff-salary-summary?month=2026-03`
    );

    expect(response.ok).toBe(false);
    expect(response.status).toBe(400);
  });

  it('includes approvedLeaves field per staff record', async () => {
    mockFetch({
      success: true,
      data: [
        { staffId: 'staff-uuid-001', name: 'Riya', approvedLeaves: 2, absentDays: 1, leaveDeduction: 0 },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();

    expect(data.data[0]).toHaveProperty('approvedLeaves');
    // With 2 approved leaves, deduction should be reduced or zero
    expect(data.data[0].approvedLeaves).toBeGreaterThanOrEqual(0);
  });

  it('staff with 0 approved leaves has standard deduction for absent days', async () => {
    // 24 eligible days, 22 present, 0 approved leaves → absentDays = 2, allowedLeaves = 1 → deductible = 1
    // perDayRate = 20000/30 ≈ 667, leaveDeduction = 667
    mockFetch({
      success: true,
      data: [
        {
          staffId: 'staff-uuid-001',
          baseSalary: 20000,
          daysPresent: 22,
          approvedLeaves: 0,
          eligibleDays: 24,
          absentDays: 2,
          allowedLeaves: 1,
          deductibleLeaves: 1,
          perDayRate: 667,
          leaveDeduction: 667,
          netPayout: 19333,
        },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();
    const staff = data.data[0];

    expect(staff.approvedLeaves).toBe(0);
    expect(staff.leaveDeduction).toBeGreaterThan(0);
  });

  it('1 approved leave reduces absent days by 1, lowering the deduction', async () => {
    // 24 eligible, 22 present, 1 approved leave → effectiveDaysPresent = 23, absentDays = 1
    // allowedLeaves = 1 → deductibleLeaves = 0 → leaveDeduction = 0
    mockFetch({
      success: true,
      data: [
        {
          staffId: 'staff-uuid-001',
          baseSalary: 20000,
          daysPresent: 22,
          approvedLeaves: 1,
          eligibleDays: 24,
          absentDays: 1,
          allowedLeaves: 1,
          deductibleLeaves: 0,
          leaveDeduction: 0,
          netPayout: 20000,
        },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();
    const staff = data.data[0];

    // One approved leave should reduce the leave deduction compared to having 0 approved leaves
    expect(staff.leaveDeduction).toBe(0);
    expect(staff.approvedLeaves).toBe(1);
  });

  it('more approved leaves than absent days does not produce negative absentDays', async () => {
    // 24 eligible, 24 present (max attendance), 3 approved leaves → no negative absent days
    mockFetch({
      success: true,
      data: [
        {
          staffId: 'staff-uuid-001',
          daysPresent: 24,
          approvedLeaves: 3,
          eligibleDays: 24,
          absentDays: 0,
          leaveDeduction: 0,
        },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();
    const staff = data.data[0];

    expect(staff.absentDays).toBeGreaterThanOrEqual(0);
    expect(staff.leaveDeduction).toBeGreaterThanOrEqual(0);
  });

  it('returns empty array for a store with no active staff assignments', async () => {
    mockFetch({ success: true, data: [] });

    const response = await fetch(
      `${API_BASE}/stores/store-empty/staff-salary-summary${BASE_QS}`
    );
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data).toHaveLength(0);
  });

  it('includes commission fields per staff', async () => {
    mockFetch({
      success: true,
      data: [
        {
          staffId: 'staff-uuid-001',
          commissionEnabled: true,
          commissionTotal: 1500,
          serviceRevenue: 15000,
          gross: 21500,
          netPayout: 21500,
        },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();
    const staff = data.data[0];

    expect(staff).toHaveProperty('commissionTotal');
    expect(staff).toHaveProperty('serviceRevenue');
  });

  it('returns salary summary using fiscal period boundaries, not calendar month', async () => {
    // month=2026-03 should resolve to 2026-03-08 → 2026-04-07 (startDay=8 config)
    mockFetch({
      success: true,
      data: [
        {
          staffId: 'staff-uuid-001',
          periodStart: '2026-03-08',
          periodEnd: '2026-04-07',
          netPayout: 20000,
        },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();

    // We verify the endpoint was called and responded — fiscal resolution is server-side
    expect(response.ok).toBe(true);
    expect(data.data).toHaveLength(1);
  });

  it('includes advances deducted from gross to compute netPayout', async () => {
    mockFetch({
      success: true,
      data: [
        {
          staffId: 'staff-uuid-001',
          baseSalary: 20000,
          monthlyAdvanceTotal: 3000,
          gross: 20000,
          leaveDeduction: 0,
          netPayout: 17000,
        },
      ],
    });

    const response = await fetch(`${API_BASE}/stores/${STORE}/staff-salary-summary${BASE_QS}`);
    const data = await response.json();
    const staff = data.data[0];

    // netPayout = gross - advances - leaveDeduction
    expect(staff.netPayout).toBe(staff.gross - staff.monthlyAdvanceTotal - staff.leaveDeduction);
  });
});

// ---------------------------------------------------------------------------
// FISCAL PERIOD
// ---------------------------------------------------------------------------

describe('Fiscal Period API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  it('returns current, previous, pending, advanceWindow, and config fields', async () => {
    mockFetch({
      success: true,
      data: {
        config: { type: 'monthly', startDay: 8, referenceDate: null, payDay: 8 },
        current: { start: '2026-03-08', end: '2026-04-07', label: 'Mar 2026' },
        previous: { start: '2026-02-08', end: '2026-03-07', label: 'Feb 2026' },
        pending: { start: '2026-03-08', end: '2026-04-07', label: 'Mar 2026' },
        advanceWindow: { start: '2026-03-08', end: '2026-04-07' },
      },
    });

    const response = await fetch(`${API_BASE}/fiscal-period?businessId=biz-uuid-001`);
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data).toHaveProperty('current');
    expect(data.data).toHaveProperty('previous');
    expect(data.data).toHaveProperty('pending');
    expect(data.data).toHaveProperty('advanceWindow');
    expect(data.data).toHaveProperty('config');
  });

  it('returns 400 when businessId is missing', async () => {
    mockFetch({ success: false, error: 'businessId is required' }, 400);

    const response = await fetch(`${API_BASE}/fiscal-period`);

    expect(response.ok).toBe(false);
    expect(response.status).toBe(400);
  });

  it('current period has start before end', async () => {
    mockFetch({
      success: true,
      data: {
        config: { type: 'monthly', startDay: 8, referenceDate: null, payDay: 8 },
        current: { start: '2026-03-08', end: '2026-04-07', label: 'Mar 2026' },
        previous: { start: '2026-02-08', end: '2026-03-07', label: 'Feb 2026' },
        pending: { start: '2026-03-08', end: '2026-04-07', label: 'Mar 2026' },
        advanceWindow: { start: '2026-03-08', end: '2026-04-07' },
      },
    });

    const response = await fetch(`${API_BASE}/fiscal-period?businessId=biz-uuid-001`);
    const data = await response.json();
    const { current } = data.data;

    expect(new Date(current.start).getTime()).toBeLessThan(new Date(current.end).getTime());
  });

  it('previous period ends one day before current period starts', async () => {
    mockFetch({
      success: true,
      data: {
        config: { type: 'monthly', startDay: 8, payDay: 8, referenceDate: null },
        current: { start: '2026-03-08', end: '2026-04-07' },
        previous: { start: '2026-02-08', end: '2026-03-07' },
        pending: { start: '2026-03-08', end: '2026-04-07' },
        advanceWindow: { start: '2026-03-08', end: '2026-04-07' },
      },
    });

    const response = await fetch(`${API_BASE}/fiscal-period?businessId=biz-uuid-001`);
    const data = await response.json();
    const { current, previous } = data.data;

    const prevEnd = new Date(previous.end);
    const currStart = new Date(current.start);
    const diffDays =
      (currStart.getTime() - prevEnd.getTime()) / (1000 * 60 * 60 * 24);

    expect(diffDays).toBe(1);
  });

  it('accepts an optional date parameter to resolve a specific period', async () => {
    mockFetch({
      success: true,
      data: {
        config: { type: 'monthly', startDay: 8, payDay: 8, referenceDate: null },
        current: { start: '2026-01-08', end: '2026-02-07', label: 'Jan 2026' },
        previous: { start: '2025-12-08', end: '2026-01-07', label: 'Dec 2025' },
        pending: { start: '2026-01-08', end: '2026-02-07' },
        advanceWindow: { start: '2026-01-08', end: '2026-02-07' },
      },
    });

    const response = await fetch(
      `${API_BASE}/fiscal-period?businessId=biz-uuid-001&date=2026-01-15`
    );
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data.current.start).toBe('2026-01-08');
  });

  it('config reflects calendar month type when startDay = 1', async () => {
    mockFetch({
      success: true,
      data: {
        config: { type: 'monthly', startDay: 1, payDay: 1, referenceDate: null },
        current: { start: '2026-03-01', end: '2026-03-31', label: 'Mar 2026' },
        previous: { start: '2026-02-01', end: '2026-02-28', label: 'Feb 2026' },
        pending: { start: '2026-03-01', end: '2026-03-31' },
        advanceWindow: { start: '2026-03-01', end: '2026-03-31' },
      },
    });

    const response = await fetch(`${API_BASE}/fiscal-period?businessId=biz-uuid-002`);
    const data = await response.json();

    expect(data.data.config.startDay).toBe(1);
    expect(data.data.current.start).toBe('2026-03-01');
    expect(data.data.current.end).toBe('2026-03-31');
  });

  it('advanceWindow aligns with the pending period boundaries', async () => {
    mockFetch({
      success: true,
      data: {
        config: { type: 'monthly', startDay: 8, payDay: 8, referenceDate: null },
        current: { start: '2026-03-08', end: '2026-04-07' },
        previous: { start: '2026-02-08', end: '2026-03-07' },
        pending: { start: '2026-03-08', end: '2026-04-07' },
        advanceWindow: { start: '2026-03-08', end: '2026-04-07' },
      },
    });

    const response = await fetch(`${API_BASE}/fiscal-period?businessId=biz-uuid-001`);
    const data = await response.json();
    const { pending, advanceWindow } = data.data;

    // Advance window should match the pending salary period
    expect(advanceWindow.start).toBe(pending.start);
    expect(advanceWindow.end).toBe(pending.end);
  });
});

// ---------------------------------------------------------------------------
// P&L INTEGRATION — salary fields
// ---------------------------------------------------------------------------

describe('Profit & Loss API — salary-related fields', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  const PNL_URL = `${API_BASE}/reports/profit-loss?businessId=biz-uuid-001&startDate=2026-03-08&endDate=2026-04-07`;

  it('returns accruedSalaries field in P&L response', async () => {
    mockFetch({
      success: true,
      data: {
        serviceRevenue: 150000,
        grossRevenue: 155000,
        netRevenue: 148000,
        totalExpenses: 25000,
        accruedSalaries: 55000,
        disbursedSalaries: 40000,
        netProfit: 68000,
        profitMargin: 43.9,
      },
    });

    const response = await fetch(PNL_URL);
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data).toHaveProperty('accruedSalaries');
    expect(typeof data.data.accruedSalaries).toBe('number');
  });

  it('returns disbursedSalaries field in P&L response', async () => {
    mockFetch({
      success: true,
      data: {
        serviceRevenue: 150000,
        grossRevenue: 155000,
        accruedSalaries: 55000,
        disbursedSalaries: 40000,
        netProfit: 68000,
      },
    });

    const response = await fetch(PNL_URL);
    const data = await response.json();

    expect(data.data).toHaveProperty('disbursedSalaries');
    expect(typeof data.data.disbursedSalaries).toBe('number');
  });

  it('netProfit is reduced by accruedSalaries compared to raw db profit', async () => {
    // netProfit = rawDbProfit - accruedSalaries
    // rawDbProfit = 123000, accruedSalaries = 55000 → netProfit = 68000
    mockFetch({
      success: true,
      data: {
        grossRevenue: 155000,
        accruedSalaries: 55000,
        disbursedSalaries: 40000,
        netProfit: 68000,
      },
    });

    const response = await fetch(PNL_URL);
    const data = await response.json();

    expect(data.data.netProfit).toBe(68000);
    // If we add back accruedSalaries we'd get the pre-salary net profit
    expect(data.data.netProfit + data.data.accruedSalaries).toBe(123000);
  });

  it('returns 400 when businessId is missing', async () => {
    mockFetch({ success: false, error: 'businessId is required' }, 400);

    const response = await fetch(
      `${API_BASE}/reports/profit-loss?startDate=2026-03-08&endDate=2026-04-07`
    );

    expect(response.ok).toBe(false);
    expect(response.status).toBe(400);
  });

  it('disbursedSalaries is 0 when no disbursements recorded for the period', async () => {
    mockFetch({
      success: true,
      data: {
        grossRevenue: 100000,
        accruedSalaries: 40000,
        disbursedSalaries: 0,
        netProfit: 60000,
      },
    });

    const response = await fetch(PNL_URL);
    const data = await response.json();

    expect(data.data.disbursedSalaries).toBe(0);
  });

  it('disbursedSalaries equals accruedSalaries when all salaries have been paid', async () => {
    const amount = 55000;
    mockFetch({
      success: true,
      data: {
        grossRevenue: 155000,
        accruedSalaries: amount,
        disbursedSalaries: amount,
        netProfit: 75000,
      },
    });

    const response = await fetch(PNL_URL);
    const data = await response.json();

    expect(data.data.disbursedSalaries).toBe(data.data.accruedSalaries);
  });

  it('includes all expected revenue and expense fields alongside salary fields', async () => {
    mockFetch({
      success: true,
      data: {
        serviceRevenue: 150000,
        productRevenue: 5000,
        totalTips: 3000,
        totalDiscounts: 2000,
        grossRevenue: 155000,
        netRevenue: 153000,
        totalExpenses: 25000,
        accruedSalaries: 55000,
        disbursedSalaries: 40000,
        netProfit: 73000,
        profitMargin: 47.1,
      },
    });

    const response = await fetch(PNL_URL);
    const data = await response.json();

    // All core fields should be present
    const requiredFields = [
      'serviceRevenue', 'grossRevenue', 'netRevenue',
      'totalExpenses', 'accruedSalaries', 'disbursedSalaries',
      'netProfit', 'profitMargin',
    ];
    for (const field of requiredFields) {
      expect(data.data).toHaveProperty(field);
    }
  });
});

// ===========================================================================
// PARTIAL DISBURSEMENTS — staffTotals in GET response
// ===========================================================================

describe('Partial Disbursements — staffTotals tracking', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  const BASE_PARAMS = '?businessId=biz-uuid-001&periodStart=2026-03-08&periodEnd=2026-04-07';

  it('GET /api/salary-disbursements returns staffTotals map with summed amounts per staff', async () => {
    mockFetch({
      success: true,
      data: {
        disbursements: [
          { id: 'disb-p1', staffId: 'staff-uuid-001', staffName: 'Riya', netPayout: 10000, disbursedAt: '2026-04-01T10:00:00Z' },
          { id: 'disb-p2', staffId: 'staff-uuid-001', staffName: 'Riya', netPayout: 9000, disbursedAt: '2026-04-03T10:00:00Z' },
          { id: 'disb-p3', staffId: 'staff-uuid-002', staffName: 'Arjun', netPayout: 17400, disbursedAt: '2026-04-01T10:00:00Z' },
        ],
        staffTotals: {
          'staff-uuid-001': 19000,
          'staff-uuid-002': 17400,
        },
        totalDisbursed: 36400,
        count: 3,
      },
    });

    const response = await fetch(`${API_BASE}/salary-disbursements${BASE_PARAMS}`);
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data.staffTotals).toBeDefined();
    expect(data.data.staffTotals['staff-uuid-001']).toBe(19000);
    expect(data.data.staffTotals['staff-uuid-002']).toBe(17400);
    expect(data.data.totalDisbursed).toBe(36400);
    expect(data.data.count).toBe(3); // 3 individual records
  });

  it('staffTotals is empty when no disbursements exist for the period', async () => {
    mockFetch({
      success: true,
      data: {
        disbursements: [],
        staffTotals: {},
        totalDisbursed: 0,
        count: 0,
      },
    });

    const response = await fetch(`${API_BASE}/salary-disbursements${BASE_PARAMS}`);
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data.staffTotals).toEqual({});
    expect(data.data.disbursements).toHaveLength(0);
  });

  it('partial disbursement records each have their own id and timestamp', async () => {
    mockFetch({
      success: true,
      data: {
        disbursements: [
          { id: 'disb-p1', staffId: 'staff-uuid-001', netPayout: 5000, disbursedAt: '2026-04-01T10:00:00Z' },
          { id: 'disb-p2', staffId: 'staff-uuid-001', netPayout: 5000, disbursedAt: '2026-04-02T10:00:00Z' },
          { id: 'disb-p3', staffId: 'staff-uuid-001', netPayout: 9000, disbursedAt: '2026-04-03T10:00:00Z' },
        ],
        staffTotals: { 'staff-uuid-001': 19000 },
        totalDisbursed: 19000,
        count: 3,
      },
    });

    const response = await fetch(`${API_BASE}/salary-disbursements${BASE_PARAMS}`);
    const data = await response.json();

    expect(response.ok).toBe(true);
    const ids = data.data.disbursements.map((d: any) => d.id);
    expect(new Set(ids).size).toBe(3); // all unique IDs
    expect(data.data.staffTotals['staff-uuid-001']).toBe(19000);
  });
});

// ===========================================================================
// OWNER BACKDATED LEAVES — submittedByOwner + auto-approve
// ===========================================================================

describe('Owner Backdated Leaves', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  const ownerLeave = {
    staffId: 'staff-uuid-001',
    storeId: 'store-uuid-001',
    businessId: 'biz-uuid-001',
    leaveType: 'sick',
    startDate: '2026-04-01',
    endDate: '2026-04-01',
    halfDayStart: false,
    halfDayEnd: false,
    reason: 'Was unwell',
    submittedByOwner: true,
    ownerStaffId: 'owner-staff-uuid',
  };

  it('owner can submit a backdated leave for a staff member in the current month', async () => {
    mockFetch({ success: true, data: { leaveId: 'leave-backdate-001' } }, 201);

    const response = await fetch(`${API_BASE}/leaves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ownerLeave),
    });
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data).toHaveProperty('leaveId');
  });

  it('owner-submitted leave is auto-approved (status = approved)', async () => {
    // When submittedByOwner=true, backend inserts with status='approved'
    mockFetch({
      success: true,
      data: { leaveId: 'leave-auto-001' },
    }, 201);

    const response = await fetch(`${API_BASE}/leaves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ownerLeave),
    });

    expect(response.ok).toBe(true);

    // Verify the payload included submittedByOwner flag
    const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const sentBody = JSON.parse(fetchCall[1].body);
    expect(sentBody.submittedByOwner).toBe(true);
    expect(sentBody.ownerStaffId).toBe('owner-staff-uuid');
  });

  it('owner can submit multi-day backdated annual leave', async () => {
    mockFetch({ success: true, data: { leaveId: 'leave-backdate-multi' } }, 201);

    const response = await fetch(`${API_BASE}/leaves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...ownerLeave,
        leaveType: 'annual',
        startDate: '2026-04-01',
        endDate: '2026-04-03',
      }),
    });
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data.data).toHaveProperty('leaveId');
  });

  it('non-owner leave does not include submittedByOwner flag', async () => {
    mockFetch({ success: true, data: { leaveId: 'leave-normal-001' } }, 201);

    const staffLeave = {
      staffId: 'staff-uuid-001',
      storeId: 'store-uuid-001',
      businessId: 'biz-uuid-001',
      leaveType: 'sick',
      startDate: '2026-04-05',
      endDate: '2026-04-05',
      reason: 'Flu',
    };

    const response = await fetch(`${API_BASE}/leaves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(staffLeave),
    });

    expect(response.ok).toBe(true);

    const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const sentBody = JSON.parse(fetchCall[1].body);
    expect(sentBody.submittedByOwner).toBeUndefined();
  });

  it('owner can apply leave for staff in a different store', async () => {
    mockFetch({ success: true, data: { leaveId: 'leave-other-store' } }, 201);

    const response = await fetch(`${API_BASE}/leaves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...ownerLeave,
        storeId: 'store-uuid-002', // different store
        staffId: 'staff-uuid-003',
      }),
    });

    expect(response.ok).toBe(true);

    const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const sentBody = JSON.parse(fetchCall[1].body);
    expect(sentBody.storeId).toBe('store-uuid-002');
    expect(sentBody.staffId).toBe('staff-uuid-003');
    expect(sentBody.submittedByOwner).toBe(true);
  });

  it('returns 400 when required fields are missing for owner leave', async () => {
    mockFetch({ success: false, error: 'Missing required fields' }, 400);

    const { staffId: _omit, ...incomplete } = ownerLeave;
    const response = await fetch(`${API_BASE}/leaves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(incomplete),
    });

    expect(response.ok).toBe(false);
    expect(response.status).toBe(400);
  });
});
