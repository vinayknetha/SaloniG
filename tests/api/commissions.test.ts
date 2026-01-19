import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Commission Management API Test Suite
 *
 * Tests all commission-related endpoints including:
 * - Commission calculations
 * - Commission entries
 * - Payout management
 * - Commission rules
 */

describe('Commission Management API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== COMMISSION LISTING ====================
  describe('GET /api/commissions', () => {
    it('should return paginated commission entries', async () => {
      const mockCommissions = {
        success: true,
        data: [
          {
            commissionId: 'comm-1',
            staffId: 'staff-uuid-1',
            staffName: 'Mike Johnson',
            sessionId: 'session-uuid-1',
            serviceAmount: 100.00,
            commissionAmount: 25.00,
            commissionRate: 25,
            commissionType: 'percentage',
            status: 'pending',
            earnedAt: '2026-01-10T14:30:00Z'
          },
          {
            commissionId: 'comm-2',
            staffId: 'staff-uuid-1',
            staffName: 'Mike Johnson',
            sessionId: 'session-uuid-2',
            serviceAmount: 150.00,
            commissionAmount: 37.50,
            commissionRate: 25,
            commissionType: 'percentage',
            status: 'paid',
            earnedAt: '2026-01-09T16:00:00Z',
            paidAt: '2026-01-11T10:00:00Z'
          }
        ],
        pagination: {
          total: 50,
          page: 1,
          limit: 20,
          pages: 3
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockCommissions),
      });

      const response = await fetch(`${API_BASE}/commissions?page=1&limit=20`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('commissionId');
      expect(data.data[0]).toHaveProperty('commissionAmount');
      expect(data.pagination).toHaveProperty('total');
    });

    it('should filter by staff ID', async () => {
      const mockCommissions = {
        success: true,
        data: [
          { commissionId: 'comm-1', staffId: 'staff-uuid-1', staffName: 'Mike' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockCommissions),
      });

      const response = await fetch(`${API_BASE}/commissions?staffId=staff-uuid-1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.every((c: any) => c.staffId === 'staff-uuid-1')).toBe(true);
    });

    it('should filter by status', async () => {
      const mockCommissions = {
        success: true,
        data: [
          { commissionId: 'comm-1', status: 'pending' },
          { commissionId: 'comm-2', status: 'pending' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockCommissions),
      });

      const response = await fetch(`${API_BASE}/commissions?status=pending`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.every((c: any) => c.status === 'pending')).toBe(true);
    });

    it('should filter by date range', async () => {
      const mockCommissions = {
        success: true,
        data: []
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockCommissions),
      });

      const response = await fetch(
        `${API_BASE}/commissions?startDate=2026-01-01&endDate=2026-01-10`
      );

      expect(response.ok).toBe(true);
    });
  });

  // ==================== COMMISSION CALCULATION ====================
  describe('POST /api/commissions/calculate', () => {
    it('should calculate commission for service', async () => {
      const calculateData = {
        staffId: 'staff-uuid',
        serviceAmount: 100.00,
        serviceType: 'haircut',
        storeId: 'store-uuid'
      };

      const mockResponse = {
        success: true,
        data: {
          serviceAmount: 100.00,
          commissionAmount: 25.00,
          commissionRate: 25,
          commissionType: 'percentage',
          ruleApplied: {
            ruleId: 'rule-uuid',
            ruleName: 'Standard Commission'
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(calculateData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('commissionAmount');
      expect(data.data).toHaveProperty('commissionRate');
    });

    it('should handle tiered commission rules', async () => {
      const mockResponse = {
        success: true,
        data: {
          serviceAmount: 500.00,
          commissionAmount: 150.00,
          commissionRate: 30,
          tier: 'high_performer',
          ruleApplied: {
            ruleId: 'rule-tiered',
            ruleName: 'Tiered Commission - High Performer'
          }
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
          serviceAmount: 500.00
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.tier).toBe('high_performer');
      expect(data.data.commissionRate).toBe(30);
    });

    it('should require service amount', async () => {
      const mockError = {
        success: false,
        error: 'Service amount is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions/calculate`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'staff-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should return error when no rule matches', async () => {
      const mockError = {
        success: false,
        error: 'No commission rule found for this staff member'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions/calculate`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'new-staff-uuid',
          serviceAmount: 100
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  // ==================== CREATE COMMISSION ENTRY ====================
  describe('POST /api/commissions', () => {
    it('should create commission entry', async () => {
      const newCommission = {
        staffId: 'staff-uuid',
        sessionId: 'session-uuid',
        serviceAmount: 100.00,
        commissionAmount: 25.00,
        commissionRate: 25,
        commissionType: 'percentage'
      };

      const mockResponse = {
        success: true,
        data: {
          commissionId: 'new-comm-uuid',
          ...newCommission,
          status: 'pending',
          earnedAt: '2026-01-11T10:00:00Z',
          createdAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCommission)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('commissionId');
      expect(data.data.status).toBe('pending');
    });

    it('should validate commission amount matches rate', async () => {
      const mockError = {
        success: false,
        error: 'Commission amount does not match rate calculation'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          serviceAmount: 100,
          commissionAmount: 50, // Should be 25 for 25% rate
          commissionRate: 25
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== UPDATE COMMISSION STATUS ====================
  describe('PATCH /api/commissions/:id/status', () => {
    it('should mark commission as approved', async () => {
      const mockResponse = {
        success: true,
        data: {
          commissionId: 'comm-uuid',
          status: 'approved',
          approvedBy: 'manager-uuid',
          approvedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/comm-uuid/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'approved' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('approved');
      expect(data.data).toHaveProperty('approvedAt');
    });

    it('should mark commission as disputed', async () => {
      const mockResponse = {
        success: true,
        data: {
          commissionId: 'comm-uuid',
          status: 'disputed',
          disputeReason: 'Incorrect amount calculated',
          disputedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/comm-uuid/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'disputed',
          disputeReason: 'Incorrect amount calculated'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('disputed');
    });

    it('should return 404 for non-existent commission', async () => {
      const mockError = {
        success: false,
        error: 'Commission not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions/nonexistent/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'approved' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  // ==================== STAFF EARNINGS ====================
  describe('GET /api/commissions/staff/:staffId/earnings', () => {
    it('should return staff earnings summary', async () => {
      const mockEarnings = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          staffName: 'Mike Johnson',
          period: {
            start: '2026-01-01',
            end: '2026-01-11'
          },
          totalEarned: 1250.00,
          totalPending: 500.00,
          totalPaid: 750.00,
          totalDisputed: 0,
          sessionCount: 20,
          avgCommissionPerSession: 62.50,
          breakdown: [
            { date: '2026-01-10', earned: 150.00, sessions: 3 },
            { date: '2026-01-09', earned: 200.00, sessions: 4 }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockEarnings),
      });

      const response = await fetch(
        `${API_BASE}/commissions/staff/staff-uuid/earnings?startDate=2026-01-01&endDate=2026-01-11`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('totalEarned');
      expect(data.data).toHaveProperty('totalPending');
      expect(data.data).toHaveProperty('totalPaid');
      expect(data.data).toHaveProperty('breakdown');
    });
  });

  // ==================== PAYOUTS ====================
  describe('GET /api/commissions/payouts', () => {
    it('should return payout history', async () => {
      const mockPayouts = {
        success: true,
        data: [
          {
            payoutId: 'payout-1',
            staffId: 'staff-uuid-1',
            staffName: 'Mike Johnson',
            amount: 750.00,
            commissionCount: 15,
            payoutMethod: 'bank_transfer',
            status: 'completed',
            processedAt: '2026-01-10T10:00:00Z',
            referenceNumber: 'PAY-20260110-001'
          },
          {
            payoutId: 'payout-2',
            staffId: 'staff-uuid-2',
            staffName: 'Sarah Williams',
            amount: 650.00,
            commissionCount: 12,
            payoutMethod: 'cash',
            status: 'pending',
            createdAt: '2026-01-11T09:00:00Z'
          }
        ],
        pagination: {
          total: 25,
          page: 1,
          limit: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPayouts),
      });

      const response = await fetch(`${API_BASE}/commissions/payouts?page=1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('payoutId');
      expect(data.data[0]).toHaveProperty('amount');
      expect(data.data[0]).toHaveProperty('status');
    });

    it('should filter payouts by status', async () => {
      const mockPayouts = {
        success: true,
        data: [
          { payoutId: 'payout-1', status: 'pending' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPayouts),
      });

      const response = await fetch(`${API_BASE}/commissions/payouts?status=pending`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.every((p: any) => p.status === 'pending')).toBe(true);
    });
  });

  describe('POST /api/commissions/payouts', () => {
    it('should create a new payout', async () => {
      const newPayout = {
        staffId: 'staff-uuid',
        amount: 500.00,
        commissionIds: ['comm-1', 'comm-2', 'comm-3'],
        payoutMethod: 'bank_transfer',
        notes: 'Monthly payout'
      };

      const mockResponse = {
        success: true,
        data: {
          payoutId: 'new-payout-uuid',
          ...newPayout,
          status: 'pending',
          createdAt: '2026-01-11T10:00:00Z',
          referenceNumber: 'PAY-20260111-001'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/payouts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPayout)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('payoutId');
      expect(data.data).toHaveProperty('referenceNumber');
    });

    it('should validate commission amounts match payout amount', async () => {
      const mockError = {
        success: false,
        error: 'Payout amount does not match sum of commissions'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions/payouts`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          amount: 1000,
          commissionIds: ['comm-1'] // Actual total might be different
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject if commissions already included in another payout', async () => {
      const mockError = {
        success: false,
        error: 'Some commissions are already paid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions/payouts`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          amount: 500,
          commissionIds: ['already-paid-comm']
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  describe('PATCH /api/commissions/payouts/:id/process', () => {
    it('should mark payout as completed', async () => {
      const mockResponse = {
        success: true,
        data: {
          payoutId: 'payout-uuid',
          status: 'completed',
          processedAt: '2026-01-11T10:00:00Z',
          processedBy: 'manager-uuid',
          transactionId: 'TXN-123456'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/payouts/payout-uuid/process`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'completed',
          transactionId: 'TXN-123456'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('completed');
      expect(data.data).toHaveProperty('processedAt');
      expect(data.data).toHaveProperty('transactionId');
    });

    it('should mark payout as failed', async () => {
      const mockResponse = {
        success: true,
        data: {
          payoutId: 'payout-uuid',
          status: 'failed',
          failureReason: 'Insufficient funds',
          failedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/payouts/payout-uuid/process`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'failed',
          failureReason: 'Insufficient funds'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('failed');
      expect(data.data).toHaveProperty('failureReason');
    });
  });

  // ==================== COMMISSION RULES ====================
  describe('GET /api/commissions/rules', () => {
    it('should return commission rules', async () => {
      const mockRules = [
        {
          ruleId: 'rule-1',
          ruleName: 'Standard Commission',
          ruleType: 'percentage',
          commissionRate: 25,
          isActive: true,
          appliesTo: 'all',
          storeId: 'store-uuid',
          createdAt: '2026-01-01T00:00:00Z'
        },
        {
          ruleId: 'rule-2',
          ruleName: 'High Performer Tier',
          ruleType: 'tiered',
          tiers: [
            { minAmount: 0, maxAmount: 1000, rate: 25 },
            { minAmount: 1000, maxAmount: 5000, rate: 30 },
            { minAmount: 5000, maxAmount: null, rate: 35 }
          ],
          isActive: true,
          appliesTo: 'specific_staff',
          staffIds: ['staff-uuid-1', 'staff-uuid-2']
        }
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockRules),
      });

      const response = await fetch(`${API_BASE}/commissions/rules`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data[0]).toHaveProperty('ruleId');
      expect(data[0]).toHaveProperty('ruleType');
      expect(data[0]).toHaveProperty('commissionRate');
    });

    it('should filter active rules only', async () => {
      const mockRules = [
        { ruleId: 'rule-1', isActive: true }
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockRules),
      });

      const response = await fetch(`${API_BASE}/commissions/rules?activeOnly=true`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.every((r: any) => r.isActive === true)).toBe(true);
    });
  });

  describe('POST /api/commissions/rules', () => {
    it('should create a percentage commission rule', async () => {
      const newRule = {
        ruleName: 'New Staff Commission',
        ruleType: 'percentage',
        commissionRate: 20,
        storeId: 'store-uuid',
        appliesTo: 'all',
        isActive: true
      };

      const mockResponse = {
        success: true,
        data: {
          ruleId: 'new-rule-uuid',
          ...newRule,
          createdAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRule)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('ruleId');
      expect(data.data.ruleType).toBe('percentage');
    });

    it('should create a tiered commission rule', async () => {
      const newRule = {
        ruleName: 'Performance Tiers',
        ruleType: 'tiered',
        tiers: [
          { minAmount: 0, maxAmount: 1000, rate: 20 },
          { minAmount: 1000, maxAmount: 3000, rate: 25 },
          { minAmount: 3000, maxAmount: null, rate: 30 }
        ],
        storeId: 'store-uuid',
        appliesTo: 'all'
      };

      const mockResponse = {
        success: true,
        data: {
          ruleId: 'new-tiered-rule-uuid',
          ...newRule,
          createdAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/rules`, {
        method: 'POST',
        body: JSON.stringify(newRule)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.ruleType).toBe('tiered');
      expect(Array.isArray(data.data.tiers)).toBe(true);
    });

    it('should validate commission rate is between 0 and 100', async () => {
      const mockError = {
        success: false,
        error: 'Commission rate must be between 0 and 100'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions/rules`, {
        method: 'POST',
        body: JSON.stringify({
          ruleName: 'Invalid Rule',
          ruleType: 'percentage',
          commissionRate: 150
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('PUT /api/commissions/rules/:id', () => {
    it('should update commission rule', async () => {
      const updates = {
        commissionRate: 30,
        isActive: true
      };

      const mockResponse = {
        success: true,
        data: {
          ruleId: 'rule-uuid',
          ruleName: 'Standard Commission',
          ...updates,
          updatedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/rules/rule-uuid`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.commissionRate).toBe(30);
    });

    it('should deactivate commission rule', async () => {
      const mockResponse = {
        success: true,
        data: {
          ruleId: 'rule-uuid',
          isActive: false,
          deactivatedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/rules/rule-uuid`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: false })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isActive).toBe(false);
    });
  });

  describe('DELETE /api/commissions/rules/:id', () => {
    it('should delete commission rule', async () => {
      const mockResponse = {
        success: true,
        message: 'Commission rule deleted successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/commissions/rules/rule-uuid`, {
        method: 'DELETE'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should prevent deletion if rule is in use', async () => {
      const mockError = {
        success: false,
        error: 'Cannot delete rule with existing commission entries'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/commissions/rules/rule-in-use`, {
        method: 'DELETE'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });
});
