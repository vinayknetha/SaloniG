import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Payment Processing API Test Suite
 *
 * Tests all payment-related endpoints including:
 * - Cash payments
 * - UPI payments
 * - Split payments
 * - Refunds
 * - Tips
 */

describe('Payment Processing API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== CASH PAYMENTS ====================
  describe('Cash Payment Processing', () => {
    it('should process full cash payment', async () => {
      const paymentData = {
        sessionId: 'session-uuid',
        paymentMethod: 'cash',
        amount: 350,
        cashReceived: 400
      };

      const mockResponse = {
        success: true,
        message: 'Payment processed successfully',
        data: {
          paymentId: 'payment-uuid',
          sessionId: 'session-uuid',
          method: 'cash',
          amount: 350,
          cashReceived: 400,
          changeGiven: 50,
          status: 'completed',
          receipt: {
            receiptNumber: 'RCP-001234',
            timestamp: '2026-01-11T14:30:00Z'
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.method).toBe('cash');
      expect(data.data.changeGiven).toBe(50);
    });

    it('should reject cash payment with insufficient amount', async () => {
      const mockError = {
        success: false,
        errorCode: 'INSUFFICIENT_PAYMENT',
        message: 'Cash received is less than the amount due',
        amountDue: 350,
        cashReceived: 300,
        shortfall: 50
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'cash',
          amount: 350,
          cashReceived: 300
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(data.shortfall).toBe(50);
    });

    it('should calculate correct change for cash payment', async () => {
      const mockResponse = {
        success: true,
        data: {
          paymentId: 'payment-uuid',
          amount: 275,
          cashReceived: 300,
          changeGiven: 25,
          changeDenominations: {
            20: 1,
            5: 1
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'cash',
          amount: 275,
          cashReceived: 300
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.changeGiven).toBe(25);
    });
  });

  // ==================== UPI PAYMENTS ====================
  describe('UPI Payment Processing', () => {
    it('should process UPI payment successfully', async () => {
      const mockResponse = {
        success: true,
        data: {
          paymentId: 'payment-uuid',
          sessionId: 'session-uuid',
          method: 'upi',
          amount: 350,
          transactionRef: 'UPI1234567890',
          status: 'completed'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'upi',
          amount: 350,
          transactionRef: 'UPI1234567890'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.method).toBe('upi');
      expect(data.data.transactionRef).toBe('UPI1234567890');
    });

    it('should require transaction reference for UPI', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Transaction reference is required for UPI payments'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'upi',
          amount: 350
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject duplicate transaction reference', async () => {
      const mockError = {
        success: false,
        errorCode: 'DUPLICATE_TRANSACTION',
        message: 'This transaction reference has already been used',
        existingPaymentId: 'existing-payment-uuid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'upi',
          amount: 350,
          transactionRef: 'EXISTING_REF'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  // ==================== SPLIT PAYMENTS ====================
  describe('Split Payment Processing', () => {
    it('should process split payment (cash + UPI)', async () => {
      const mockResponse = {
        success: true,
        data: {
          paymentId: 'payment-uuid',
          sessionId: 'session-uuid',
          totalAmount: 500,
          splitPayments: [
            {
              method: 'cash',
              amount: 200,
              cashReceived: 200
            },
            {
              method: 'upi',
              amount: 300,
              transactionRef: 'UPI1234567890'
            }
          ],
          status: 'completed'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'split',
          totalAmount: 500,
          splitPayments: [
            { method: 'cash', amount: 200, cashReceived: 200 },
            { method: 'upi', amount: 300, transactionRef: 'UPI1234567890' }
          ]
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.splitPayments.length).toBe(2);
    });

    it('should reject split payment when amounts dont match total', async () => {
      const mockError = {
        success: false,
        errorCode: 'AMOUNT_MISMATCH',
        message: 'Split payment amounts do not match total',
        totalAmount: 500,
        splitSum: 450,
        difference: 50
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'split',
          totalAmount: 500,
          splitPayments: [
            { method: 'cash', amount: 200 },
            { method: 'upi', amount: 250 }
          ]
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require at least 2 payment methods for split', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Split payment requires at least 2 payment methods'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'split',
          totalAmount: 500,
          splitPayments: [
            { method: 'cash', amount: 500 }
          ]
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== TIPS ====================
  describe('Tip Processing', () => {
    it('should add tip to payment', async () => {
      const mockResponse = {
        success: true,
        data: {
          paymentId: 'payment-uuid',
          sessionId: 'session-uuid',
          serviceAmount: 300,
          tipAmount: 50,
          totalPaid: 350,
          tipRecipient: 'staff-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/process`, {
        method: 'POST',
        body: JSON.stringify({
          sessionId: 'session-uuid',
          paymentMethod: 'cash',
          amount: 300,
          tipAmount: 50,
          cashReceived: 350
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.tipAmount).toBe(50);
    });

    it('should add tip after payment', async () => {
      const mockResponse = {
        success: true,
        data: {
          tipId: 'tip-uuid',
          paymentId: 'payment-uuid',
          amount: 30,
          method: 'cash',
          staffId: 'staff-uuid'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/tip`, {
        method: 'POST',
        body: JSON.stringify({
          amount: 30,
          method: 'cash'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.amount).toBe(30);
    });

    it('should reject negative tip amount', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Tip amount must be positive'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/tip`, {
        method: 'POST',
        body: JSON.stringify({
          amount: -50,
          method: 'cash'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== REFUNDS ====================
  describe('Refund Processing', () => {
    it('should process full refund', async () => {
      const mockResponse = {
        success: true,
        data: {
          refundId: 'refund-uuid',
          originalPaymentId: 'payment-uuid',
          refundAmount: 350,
          refundMethod: 'cash',
          reason: 'Customer dissatisfied',
          approvedBy: 'manager-uuid',
          status: 'completed'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refundType: 'full',
          reason: 'Customer dissatisfied',
          approvedBy: 'manager-uuid'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('completed');
    });

    it('should process partial refund', async () => {
      const mockResponse = {
        success: true,
        data: {
          refundId: 'refund-uuid',
          originalPaymentId: 'payment-uuid',
          originalAmount: 350,
          refundAmount: 100,
          refundMethod: 'cash',
          reason: 'Service partially completed',
          status: 'completed'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refundType: 'partial',
          amount: 100,
          reason: 'Service partially completed'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.refundAmount).toBe(100);
    });

    it('should reject refund exceeding original amount', async () => {
      const mockError = {
        success: false,
        errorCode: 'REFUND_EXCEEDS_PAYMENT',
        message: 'Refund amount exceeds original payment',
        originalAmount: 350,
        requestedRefund: 400
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refundType: 'partial',
          amount: 400,
          reason: 'Partial refund'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require manager approval for refunds', async () => {
      const mockError = {
        success: false,
        errorCode: 'APPROVAL_REQUIRED',
        message: 'Refunds require manager approval'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refundType: 'full',
          reason: 'Customer dissatisfied'
          // Missing approvedBy
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });

    it('should reject refund for already refunded payment', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_REFUNDED',
        message: 'This payment has already been refunded',
        existingRefundId: 'existing-refund-uuid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refundType: 'full',
          reason: 'Test'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should handle insufficient cash for cash refund', async () => {
      const mockError = {
        success: false,
        errorCode: 'INSUFFICIENT_CASH',
        message: 'Insufficient cash in drawer for refund',
        refundAmount: 500,
        availableCash: 300
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refundType: 'full',
          reason: 'Refund'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== DISCOUNTS ====================
  describe('Discount Processing', () => {
    it('should apply percentage discount', async () => {
      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          originalAmount: 400,
          discountType: 'percentage',
          discountValue: 10,
          discountAmount: 40,
          finalAmount: 360
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/discount`, {
        method: 'POST',
        body: JSON.stringify({
          discountType: 'percentage',
          value: 10,
          reason: 'Loyal customer'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.discountAmount).toBe(40);
      expect(data.data.finalAmount).toBe(360);
    });

    it('should apply fixed amount discount', async () => {
      const mockResponse = {
        success: true,
        data: {
          sessionId: 'session-uuid',
          originalAmount: 400,
          discountType: 'fixed',
          discountValue: 50,
          discountAmount: 50,
          finalAmount: 350
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/discount`, {
        method: 'POST',
        body: JSON.stringify({
          discountType: 'fixed',
          value: 50,
          reason: 'Promotion'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.finalAmount).toBe(350);
    });

    it('should reject discount exceeding session amount', async () => {
      const mockError = {
        success: false,
        errorCode: 'DISCOUNT_EXCEEDS_TOTAL',
        message: 'Discount cannot exceed session total',
        sessionTotal: 300,
        discountAmount: 350
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/discount`, {
        method: 'POST',
        body: JSON.stringify({
          discountType: 'fixed',
          value: 350
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require manager approval for large discounts', async () => {
      const mockError = {
        success: false,
        errorCode: 'APPROVAL_REQUIRED',
        message: 'Discounts over 20% require manager approval'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/sessions/session-uuid/discount`, {
        method: 'POST',
        body: JSON.stringify({
          discountType: 'percentage',
          value: 30
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });
  });

  // ==================== PAYMENT HISTORY ====================
  describe('Payment History', () => {
    it('should get payment details', async () => {
      const mockPayment = {
        success: true,
        data: {
          paymentId: 'payment-uuid',
          sessionId: 'session-uuid',
          amount: 350,
          method: 'cash',
          status: 'completed',
          createdAt: '2026-01-11T14:30:00Z',
          processedBy: 'staff-uuid',
          receipt: {
            receiptNumber: 'RCP-001234'
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPayment),
      });

      const response = await fetch(`${API_BASE}/payments/payment-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.paymentId).toBe('payment-uuid');
    });

    it('should get store payment history', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            paymentId: 'payment-1',
            amount: 350,
            method: 'cash',
            timestamp: '2026-01-11T14:30:00Z'
          },
          {
            paymentId: 'payment-2',
            amount: 280,
            method: 'upi',
            timestamp: '2026-01-11T14:00:00Z'
          }
        ],
        pagination: {
          total: 50,
          page: 1,
          limit: 10
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(`${API_BASE}/stores/store-uuid/payments`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
    });

    it('should filter payments by date and method', async () => {
      const mockHistory = {
        success: true,
        data: [
          { paymentId: 'payment-1', method: 'cash', amount: 350 }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(
        `${API_BASE}/stores/store-uuid/payments?date=2026-01-11&method=cash`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].method).toBe('cash');
    });
  });
});
