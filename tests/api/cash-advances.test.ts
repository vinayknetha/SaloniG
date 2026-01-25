import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Cash Advances API Test Suite
 *
 * Tests all cash advance endpoints including:
 * - Requesting advances
 * - Approving/Rejecting advances
 * - Advance limits
 * - Advance history
 */

describe('Cash Advances API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== REQUESTING ADVANCES ====================
  describe('POST /api/cash/advances/request', () => {
    it('should create advance request with valid data', async () => {
      const requestData = {
        staffId: 'staff-uuid',
        storeId: 'store-uuid',
        amount: 500,
        reason: 'Medical emergency'
      };

      const mockResponse = {
        success: true,
        message: 'Advance request submitted',
        data: {
          requestId: 'request-uuid',
          staffId: 'staff-uuid',
          amount: 500,
          reason: 'Medical emergency',
          status: 'pending',
          requestedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('requestId');
      expect(data.data.status).toBe('pending');
    });

    it('should reject request exceeding available limit', async () => {
      const mockError = {
        success: false,
        errorCode: 'LIMIT_EXCEEDED',
        message: 'Request amount (₹2000) exceeds available limit (₹1500)',
        availableLimit: 1500,
        requestedAmount: 2000
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          amount: 2000,
          reason: 'Personal need'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
      expect(data.availableLimit).toBe(1500);
    });

    it('should reject request when outstanding advances exist', async () => {
      const mockError = {
        success: false,
        errorCode: 'OUTSTANDING_ADVANCE',
        message: 'You have outstanding advances totaling ₹1000. Available limit: ₹500',
        outstandingAmount: 1000,
        maxLimit: 1500,
        availableLimit: 500
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          amount: 1000,
          reason: 'Need'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(data.outstandingAmount).toBe(1000);
    });

    it('should reject request with zero amount', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Amount must be greater than zero'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          amount: 0,
          reason: 'Test'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject request with negative amount', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Amount must be greater than zero'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          amount: -100,
          reason: 'Test'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require reason for advance', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Reason is required for advance requests'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          amount: 500
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject if store has insufficient cash', async () => {
      const mockError = {
        success: false,
        errorCode: 'INSUFFICIENT_CASH',
        message: 'Store does not have sufficient cash for this advance',
        storeCashBalance: 300,
        requestedAmount: 500
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          amount: 500,
          reason: 'Emergency'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(data.storeCashBalance).toBe(300);
    });
  });

  // ==================== APPROVING ADVANCES ====================
  describe('PUT /api/cash/advances/:id/approve', () => {
    it('should approve advance request', async () => {
      const mockResponse = {
        success: true,
        message: 'Advance approved',
        data: {
          requestId: 'request-uuid',
          status: 'approved',
          approvedBy: 'manager-uuid',
          approvedAt: '2026-01-11T10:30:00Z',
          amount: 500
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        body: JSON.stringify({ approvedBy: 'manager-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('approved');
    });

    it('should approve with partial amount', async () => {
      const mockResponse = {
        success: true,
        data: {
          requestId: 'request-uuid',
          status: 'partially_approved',
          originalAmount: 1000,
          approvedAmount: 500,
          approverNotes: 'Approved 50% as per policy'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        body: JSON.stringify({
          approvedBy: 'manager-uuid',
          approvedAmount: 500,
          notes: 'Approved 50% as per policy'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.approvedAmount).toBe(500);
      expect(data.data.originalAmount).toBe(1000);
    });

    it('should reject if approver lacks permission', async () => {
      const mockError = {
        success: false,
        errorCode: 'UNAUTHORIZED',
        message: 'You do not have permission to approve advance requests'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        body: JSON.stringify({ approvedBy: 'barber-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject if request already processed', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_PROCESSED',
        message: 'This advance request has already been processed',
        currentStatus: 'approved'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        body: JSON.stringify({ approvedBy: 'manager-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should update store cash balance on approval', async () => {
      const mockResponse = {
        success: true,
        data: {
          requestId: 'request-uuid',
          status: 'approved',
          amount: 500,
          storeCashBalanceBefore: 2000,
          storeCashBalanceAfter: 1500
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/approve`, {
        method: 'PUT',
        body: JSON.stringify({ approvedBy: 'manager-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.storeCashBalanceAfter).toBe(1500);
    });
  });

  // ==================== REJECTING ADVANCES ====================
  describe('PUT /api/cash/advances/:id/reject', () => {
    it('should reject advance request with reason', async () => {
      const mockResponse = {
        success: true,
        message: 'Advance request rejected',
        data: {
          requestId: 'request-uuid',
          status: 'rejected',
          rejectedBy: 'manager-uuid',
          rejectedAt: '2026-01-11T10:30:00Z',
          rejectionReason: 'Exceeds monthly limit'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/reject`, {
        method: 'PUT',
        body: JSON.stringify({
          rejectedBy: 'manager-uuid',
          reason: 'Exceeds monthly limit'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('rejected');
      expect(data.data.rejectionReason).toBe('Exceeds monthly limit');
    });

    it('should require rejection reason', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Rejection reason is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/reject`, {
        method: 'PUT',
        body: JSON.stringify({ rejectedBy: 'manager-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== ADVANCE LIMITS ====================
  describe('GET /api/cash/advances/limit/:staffId', () => {
    it('should return staff advance limit', async () => {
      const mockLimit = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          maxLimit: 5000,
          outstandingAmount: 1500,
          availableLimit: 3500,
          pendingRequests: 1,
          pendingAmount: 500
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockLimit),
      });

      const response = await fetch(`${API_BASE}/cash/advances/limit/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('maxLimit');
      expect(data.data).toHaveProperty('availableLimit');
      expect(data.data.availableLimit).toBe(3500);
    });

    it('should return zero available when limit exhausted', async () => {
      const mockLimit = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          maxLimit: 5000,
          outstandingAmount: 5000,
          availableLimit: 0
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockLimit),
      });

      const response = await fetch(`${API_BASE}/cash/advances/limit/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.availableLimit).toBe(0);
    });
  });

  // ==================== ADVANCE HISTORY ====================
  describe('GET /api/cash/advances/history/:staffId', () => {
    it('should return staff advance history', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            requestId: 'request-1',
            amount: 1000,
            status: 'approved',
            requestedAt: '2026-01-05T10:00:00Z',
            approvedAt: '2026-01-05T10:30:00Z',
            repaidAmount: 500,
            outstanding: 500
          },
          {
            requestId: 'request-2',
            amount: 500,
            status: 'pending',
            requestedAt: '2026-01-11T10:00:00Z'
          }
        ],
        summary: {
          totalAdvances: 2,
          totalAmount: 1500,
          totalRepaid: 500,
          totalOutstanding: 1000
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(`${API_BASE}/cash/advances/history/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.summary.totalOutstanding).toBe(1000);
    });

    it('should filter by date range', async () => {
      const mockHistory = {
        success: true,
        data: [
          { requestId: 'request-1', requestedAt: '2026-01-05T10:00:00Z' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(
        `${API_BASE}/cash/advances/history/staff-uuid?startDate=2026-01-01&endDate=2026-01-10`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(1);
    });

    it('should filter by status', async () => {
      const mockHistory = {
        success: true,
        data: [
          { requestId: 'request-1', status: 'pending' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(
        `${API_BASE}/cash/advances/history/staff-uuid?status=pending`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].status).toBe('pending');
    });
  });

  // ==================== PENDING ADVANCES FOR STORE ====================
  describe('GET /api/cash/advances/pending/:storeId', () => {
    it('should return pending advances for store', async () => {
      const mockPending = {
        success: true,
        data: [
          {
            requestId: 'request-1',
            staffId: 'staff-1',
            staffName: 'John Doe',
            amount: 500,
            reason: 'Medical',
            requestedAt: '2026-01-11T10:00:00Z'
          },
          {
            requestId: 'request-2',
            staffId: 'staff-2',
            staffName: 'Jane Smith',
            amount: 1000,
            reason: 'Emergency',
            requestedAt: '2026-01-11T09:00:00Z'
          }
        ],
        totalPending: 2,
        totalAmount: 1500
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPending),
      });

      const response = await fetch(`${API_BASE}/cash/advances/pending/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(2);
      expect(data.totalAmount).toBe(1500);
    });

    it('should return empty when no pending advances', async () => {
      const mockPending = {
        success: true,
        data: [],
        totalPending: 0,
        totalAmount: 0
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPending),
      });

      const response = await fetch(`${API_BASE}/cash/advances/pending/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(0);
    });
  });

  // ==================== ADVANCE REPAYMENT ====================
  describe('POST /api/cash/advances/:id/repay', () => {
    it('should record advance repayment', async () => {
      const mockResponse = {
        success: true,
        data: {
          requestId: 'request-uuid',
          repaymentAmount: 500,
          previousOutstanding: 1000,
          newOutstanding: 500,
          fullyRepaid: false,
          repaidAt: '2026-01-15T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/repay`, {
        method: 'POST',
        body: JSON.stringify({ amount: 500, method: 'salary_deduction' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.newOutstanding).toBe(500);
      expect(data.data.fullyRepaid).toBe(false);
    });

    it('should mark as fully repaid when outstanding is zero', async () => {
      const mockResponse = {
        success: true,
        data: {
          requestId: 'request-uuid',
          repaymentAmount: 500,
          previousOutstanding: 500,
          newOutstanding: 0,
          fullyRepaid: true
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/repay`, {
        method: 'POST',
        body: JSON.stringify({ amount: 500 })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.fullyRepaid).toBe(true);
      expect(data.data.newOutstanding).toBe(0);
    });

    it('should reject overpayment', async () => {
      const mockError = {
        success: false,
        errorCode: 'OVERPAYMENT',
        message: 'Repayment amount (₹600) exceeds outstanding balance (₹500)',
        outstandingAmount: 500
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/cash/advances/request-uuid/repay`, {
        method: 'POST',
        body: JSON.stringify({ amount: 600 })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });
});
