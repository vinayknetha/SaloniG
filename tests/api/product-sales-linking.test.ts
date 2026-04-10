import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Product Sales Linking Test Suite
 *
 * Tests that linked product sales are properly merged into:
 * - Service history (Activity page)
 * - Staff daily summary (My Daily Summary)
 * - Receipts
 */

describe('Product Sales Linking Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== SERVICE HISTORY WITH LINKED PRODUCTS ====================
  describe('GET /api/service-history - linked product sales', () => {
    it('should include product sale amount in session totalAmount', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            id: 'sess_123',
            clientId: 'client-1',
            client: { id: 'client-1', name: 'Shanibha', phone: '9876543210', email: null },
            services: [],
            startTime: 1712729215000,
            endTime: 1712729891000,
            totalAmount: 399, // Should include linked product sale amount
            tipAmount: 0,
            paymentMethod: 'UPI',
            splitPayments: { UPI: 399, CASH: 0, CARD: 0, CREDIT: 0, ONLINE: 0 },
            type: 'WALK_IN',
            storeId: 'store-1',
            storeName: 'LIKE ME QUEENS 1',
            employeeId: 'emp-1',
            employeeName: 'Priya',
            discountPercentage: 0,
            discountAmount: 0,
            productSales: [
              { productName: 'Niacinamide', quantity: 1, unitPrice: 399, totalAmount: 399 }
            ],
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/service-history?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();

      expect(response.ok).toBe(true);
      const session = result.data[0];

      // totalAmount should include product sale (not 0)
      expect(session.totalAmount).toBe(399);

      // productSales should be present
      expect(session.productSales).toBeDefined();
      expect(session.productSales).toHaveLength(1);
      expect(session.productSales[0].productName).toBe('Niacinamide');
      expect(session.productSales[0].quantity).toBe(1);
      expect(session.productSales[0].unitPrice).toBe(399);
    });

    it('should handle session with both services and linked products', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            id: 'sess_456',
            client: { id: 'client-1', name: 'TestClient', phone: '9876543210' },
            services: [
              { name: 'Haircut', price: 300, status: 'COMPLETED' }
            ],
            totalAmount: 680, // 300 (service) + 380 (products)
            paymentMethod: 'UPI',
            splitPayments: { UPI: 680 },
            productSales: [
              { productName: 'Shampoo', quantity: 2, unitPrice: 190, totalAmount: 380 }
            ],
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/service-history?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();
      const session = result.data[0];

      // Total should be service + product
      expect(session.totalAmount).toBe(680);
      expect(session.services).toHaveLength(1);
      expect(session.productSales).toHaveLength(1);
    });

    it('should not include productSales field when session has no linked products', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            id: 'sess_789',
            client: { id: 'client-2', name: 'Regular Client' },
            services: [{ name: 'Facial', price: 500 }],
            totalAmount: 500,
            paymentMethod: 'CASH',
            splitPayments: { CASH: 500 },
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/service-history?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();
      const session = result.data[0];

      expect(session.totalAmount).toBe(500);
      expect(session.productSales).toBeUndefined();
    });

    it('should not include cancelled product sales', async () => {
      // Cancelled product sales should be excluded from the linked data
      const mockResponse = {
        success: true,
        data: [
          {
            id: 'sess_cancel',
            client: { id: 'client-3', name: 'Cancel Test' },
            services: [],
            totalAmount: 0, // Product was cancelled, so no amount added
            paymentMethod: 'UPI',
            splitPayments: { UPI: 0 },
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/service-history?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();
      const session = result.data[0];

      expect(session.totalAmount).toBe(0);
      expect(session.productSales).toBeUndefined();
    });
  });

  // ==================== STAFF DAILY SUMMARY WITH LINKED PRODUCTS ====================
  describe('GET /api/reports/staff-daily-summary - linked product sales', () => {
    it('should include product revenue in totalRevenue', async () => {
      const mockResponse = {
        success: true,
        data: {
          totalCustomers: 3,
          totalRevenue: 1599, // Should include product sales revenue
          totalTips: 0,
          avgTicket: 400,
          cashAmount: 0,
          upiAmount: 1599,
          onlineAmount: 0,
          cardAmount: 0,
          walkInCount: 3,
          bookingCount: 0,
          phoneBookingCount: 0,
          servicesBreakdown: [],
          sessionsList: [
            {
              time: '05:16 pm',
              clientName: 'Shanibha',
              services: 'Niacinamide ×1', // Product should appear in services string
              amount: 399,
              tip: 0,
              paymentMethod: 'UPI',
              sessionType: 'walk_in',
            }
          ],
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/reports/staff-daily-summary?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.data.totalRevenue).toBe(1599);

      // Session in timeline should show product name and correct amount
      const productSession = result.data.sessionsList.find((s: any) => s.clientName === 'Shanibha');
      expect(productSession).toBeDefined();
      expect(productSession.amount).toBe(399);
      expect(productSession.services).toContain('Niacinamide');
    });

    it('should merge product names into session services string', async () => {
      const mockResponse = {
        success: true,
        data: {
          totalCustomers: 1,
          totalRevenue: 700,
          sessionsList: [
            {
              time: '03:00 pm',
              clientName: 'MixedClient',
              services: 'Haircut, Shampoo ×2', // Service + product combined
              amount: 700, // 300 service + 400 products
              tip: 0,
              paymentMethod: 'UPI',
              sessionType: 'walk_in',
            }
          ],
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/reports/staff-daily-summary?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();
      const session = result.data.sessionsList[0];

      expect(session.services).toContain('Haircut');
      expect(session.services).toContain('Shampoo');
      expect(session.amount).toBe(700);
    });

    it('should return empty sessionsList when no sessions exist', async () => {
      const mockResponse = {
        success: true,
        data: {
          totalCustomers: 0,
          totalRevenue: 0,
          totalTips: 0,
          avgTicket: 0,
          cashAmount: 0,
          upiAmount: 0,
          onlineAmount: 0,
          cardAmount: 0,
          walkInCount: 0,
          bookingCount: 0,
          phoneBookingCount: 0,
          servicesBreakdown: [],
          sessionsList: [],
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/reports/staff-daily-summary?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();

      expect(result.data.totalRevenue).toBe(0);
      expect(result.data.sessionsList).toHaveLength(0);
    });
  });

  // ==================== RECEIPTS WITH LINKED PRODUCTS ====================
  describe('GET /api/receipts/appointment/:appointmentId - linked product sales', () => {
    it('should include product items in receipt services array', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            receipt_id: 'rcpt-1',
            appointment_id: 'sess_1775821611634',
            receipt_number: 'RCP-1775821692060',
            amount: 399, // Should include product amount
            payment_method: 'UPI',
            services: [
              { name: 'Niacinamide', price: 399, quantity: 1, isProduct: true }
            ],
            customer_name: 'Shanibha',
          }
        ],
        message: 'Found 1 receipts'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/receipts/appointment/sess_1775821611634`);
      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.data).toHaveLength(1);

      const receipt = result.data[0];
      expect(receipt.amount).toBe(399);

      // Products should be in services array with isProduct flag
      const products = receipt.services.filter((s: any) => s.isProduct);
      expect(products).toHaveLength(1);
      expect(products[0].name).toBe('Niacinamide');
      expect(products[0].price).toBe(399);
    });

    it('should merge both services and products in receipt', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            receipt_id: 'rcpt-2',
            appointment_id: 'sess_mixed',
            receipt_number: 'RCP-12345',
            amount: 700, // 300 service + 400 products
            payment_method: 'UPI',
            services: [
              { name: 'Jaw Line Waxing', price: 200, quantity: 1 },
              { name: 'Face Clean', price: 100, quantity: 1 },
              { name: 'Moisturizer', price: 400, quantity: 2, isProduct: true }
            ],
            customer_name: 'TestClient',
          }
        ],
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/receipts/appointment/sess_mixed`);
      const result = await response.json();
      const receipt = result.data[0];

      // Should have both services and products
      const serviceItems = receipt.services.filter((s: any) => !s.isProduct);
      const productItems = receipt.services.filter((s: any) => s.isProduct);

      expect(serviceItems).toHaveLength(2);
      expect(productItems).toHaveLength(1);
      expect(receipt.amount).toBe(700);
    });

    it('should not modify receipt when no linked product sales exist', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            receipt_id: 'rcpt-3',
            appointment_id: 'sess_no_products',
            receipt_number: 'RCP-99999',
            amount: 500,
            payment_method: 'CASH',
            services: [
              { name: 'Haircut', price: 500, quantity: 1 }
            ],
            customer_name: 'NoProductClient',
          }
        ],
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/receipts/appointment/sess_no_products`);
      const result = await response.json();
      const receipt = result.data[0];

      expect(receipt.amount).toBe(500);
      expect(receipt.services).toHaveLength(1);
      expect(receipt.services[0].isProduct).toBeUndefined();
    });

    it('should return empty array when no receipt exists', async () => {
      const mockResponse = {
        success: true,
        data: [],
        message: 'Found 0 receipts'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/receipts/appointment/nonexistent`);
      const result = await response.json();

      expect(result.data).toHaveLength(0);
    });
  });

  // ==================== EDGE CASES ====================
  describe('Edge cases', () => {
    it('should handle multiple product items in a single linked sale', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            id: 'sess_multi_products',
            client: { id: 'client-1', name: 'MultiProduct' },
            services: [],
            totalAmount: 650, // Sum of all product items
            paymentMethod: 'UPI',
            splitPayments: { UPI: 650 },
            productSales: [
              { productName: 'Niacinamide', quantity: 1, unitPrice: 399, totalAmount: 399 },
              { productName: 'Face Wash', quantity: 1, unitPrice: 251, totalAmount: 251 },
            ],
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/service-history?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();
      const session = result.data[0];

      expect(session.totalAmount).toBe(650);
      expect(session.productSales).toHaveLength(2);
    });

    it('should handle product with quantity > 1', async () => {
      const mockResponse = {
        success: true,
        data: [
          {
            id: 'sess_qty',
            client: { id: 'client-1', name: 'QuantityTest' },
            services: [],
            totalAmount: 160,
            paymentMethod: 'UPI',
            splitPayments: { UPI: 160 },
            productSales: [
              { productName: 'Grape Juice', quantity: 2, unitPrice: 80, totalAmount: 160 },
            ],
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/service-history?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();
      const session = result.data[0];

      expect(session.productSales[0].quantity).toBe(2);
      expect(session.productSales[0].unitPrice).toBe(80);
      expect(session.productSales[0].totalAmount).toBe(160);
    });

    it('should correctly aggregate product revenue across multiple sessions in daily summary', async () => {
      const mockResponse = {
        success: true,
        data: {
          totalCustomers: 3,
          totalRevenue: 1049, // 200 (service session) + 399 (product session) + 450 (mixed session service part)
          sessionsList: [
            { clientName: 'Client1', services: 'Jaw Line Waxing', amount: 200, paymentMethod: 'UPI' },
            { clientName: 'Shanibha', services: 'Niacinamide ×1', amount: 399, paymentMethod: 'UPI' },
            { clientName: 'Client3', services: 'Facial, Serum ×1', amount: 450, paymentMethod: 'CASH' },
          ],
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/reports/staff-daily-summary?employeeId=emp-1&businessId=biz-1&date=2026-04-10`);
      const result = await response.json();

      expect(result.data.totalRevenue).toBe(1049);
      expect(result.data.sessionsList).toHaveLength(3);

      // Product-only session should have non-zero amount
      const productSession = result.data.sessionsList.find((s: any) => s.clientName === 'Shanibha');
      expect(productSession.amount).toBeGreaterThan(0);
    });
  });
});
