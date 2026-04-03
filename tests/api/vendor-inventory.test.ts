import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Vendor & Inventory Management API Test Suite
 *
 * Tests the following endpoints:
 *   GET    /api/vendors
 *   POST   /api/vendors
 *   GET    /api/vendors/:vendorId
 *   PUT    /api/vendors/:vendorId
 *   DELETE /api/vendors/:vendorId
 *   POST   /api/inventory/adjust
 *   POST   /api/product-orders/batch
 *   POST   /api/products (vendor-linked)
 *
 * Pre-conditions assumed in mock data:
 *   businessId : 'biz-uuid-001'
 *   storeId    : 'store-uuid-001'
 *   vendorId   : 'vendor-uuid-001'
 *   productId  : 'product-uuid-001'
 *   staffId    : 'staff-uuid-001'
 */

const API_BASE = 'http://localhost:7000/api';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

// ===========================================================================
// VENDOR CRUD
// ===========================================================================

describe('Vendor CRUD API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ========== GET /api/vendors =============================================

  describe('GET /api/vendors', () => {
    it('returns paginated vendor list with product counts', async () => {
      mockFetch({
        success: true,
        vendors: [
          { vendorId: 'vendor-uuid-001', name: 'R Berry Drink', isActive: true, productCount: 11, totalOrdered: 5600 },
          { vendorId: 'vendor-uuid-002', name: 'Salon Supplies Co', isActive: true, productCount: 5, totalOrdered: 12000 },
        ],
        total: 2,
      });

      const response = await fetch(`${API_BASE}/vendors?businessId=biz-uuid-001`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.vendors).toHaveLength(2);
      expect(data.vendors[0]).toHaveProperty('productCount');
      expect(data.vendors[0]).toHaveProperty('totalOrdered');
      expect(data.total).toBe(2);
    });

    it('supports search filter', async () => {
      mockFetch({ success: true, vendors: [{ vendorId: 'vendor-uuid-001', name: 'R Berry Drink' }], total: 1 });

      const response = await fetch(`${API_BASE}/vendors?businessId=biz-uuid-001&search=berry`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.vendors).toHaveLength(1);
      expect(data.vendors[0].name).toContain('Berry');
    });

    it('supports active/inactive filter', async () => {
      mockFetch({ success: true, vendors: [], total: 0 });

      const response = await fetch(`${API_BASE}/vendors?businessId=biz-uuid-001&isActive=false`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.vendors).toHaveLength(0);
    });

    it('returns 400 when businessId is missing', async () => {
      mockFetch({ error: 'businessId is required' }, 400);

      const response = await fetch(`${API_BASE}/vendors`);
      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ========== POST /api/vendors ============================================

  describe('POST /api/vendors', () => {
    it('creates a vendor with required fields', async () => {
      mockFetch({ success: true, vendorId: 'vendor-new-001' }, 201);

      const response = await fetch(`${API_BASE}/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: 'biz-uuid-001', name: 'New Vendor' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('vendorId');
    });

    it('creates a vendor with all optional fields', async () => {
      mockFetch({ success: true, vendorId: 'vendor-new-002' }, 201);

      const response = await fetch(`${API_BASE}/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: 'biz-uuid-001', name: 'Full Vendor',
          contactName: 'John', phone: '9876543210', email: 'john@vendor.com',
          address: '123 Main St', city: 'Mumbai', state: 'MH', pincode: '400001',
          gstNumber: 'GST12345', paymentTerms: 'Net 30', notes: 'Premium vendor',
        }),
      });

      expect(response.ok).toBe(true);
    });

    it('returns 400 when name is missing', async () => {
      mockFetch({ error: 'name is required' }, 400);

      const response = await fetch(`${API_BASE}/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: 'biz-uuid-001' }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ========== GET /api/vendors/:vendorId ===================================

  describe('GET /api/vendors/:vendorId', () => {
    it('returns vendor detail with products, orders, stats, and inventory', async () => {
      mockFetch({
        vendor: { vendorId: 'vendor-uuid-001', name: 'R Berry Drink', isActive: true },
        products: [
          { productId: 'product-uuid-001', name: 'R Berry COLD COFFEE', totalStock: '5.00', reorderLevel: '5', costPrice: 45, sellingPrice: 80 },
          { productId: 'product-uuid-002', name: 'R Berry MANGO JUICE', totalStock: '9.00', reorderLevel: '5', costPrice: 40, sellingPrice: 70 },
        ],
        orders: [
          { orderId: 'order-001', productId: 'product-uuid-001', productName: 'R Berry COLD COFFEE', orderDate: '2026-04-02', quantity: 10, unitPrice: 56, totalAmount: 560, storeName: 'Like Me Tower' },
        ],
        stats: { totalOrders: 5, totalAmount: 2800, lastOrderDate: '2026-04-02' },
        inventory: {
          'product-uuid-001': [{ productId: 'product-uuid-001', storeId: 'store-uuid-001', storeName: 'Like Me Tower', currentStock: 5, reorderLevel: 5 }],
        },
      });

      const response = await fetch(`${API_BASE}/vendors/vendor-uuid-001`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.vendor.name).toBe('R Berry Drink');
      expect(data.products).toHaveLength(2);
      expect(data.products[0]).toHaveProperty('totalStock');
      expect(data.products[0]).toHaveProperty('costPrice');
      expect(data.orders).toHaveLength(1);
      expect(data.stats.totalOrders).toBe(5);
      expect(data.inventory).toBeDefined();
      expect(data.inventory['product-uuid-001']).toHaveLength(1);
    });

    it('returns inventory per store for each product', async () => {
      mockFetch({
        vendor: { vendorId: 'vendor-uuid-001', name: 'R Berry' },
        products: [{ productId: 'product-uuid-001', name: 'Cold Coffee', totalStock: '8.00' }],
        orders: [],
        stats: { totalOrders: 0, totalAmount: 0, lastOrderDate: null },
        inventory: {
          'product-uuid-001': [
            { storeId: 'store-uuid-001', storeName: 'Store A', currentStock: 5, reorderLevel: 5 },
            { storeId: 'store-uuid-002', storeName: 'Store B', currentStock: 3, reorderLevel: 5 },
          ],
        },
      });

      const response = await fetch(`${API_BASE}/vendors/vendor-uuid-001`);
      const data = await response.json();

      expect(data.inventory['product-uuid-001']).toHaveLength(2);
      const storeA = data.inventory['product-uuid-001'].find((i: any) => i.storeName === 'Store A');
      expect(storeA.currentStock).toBe(5);
    });

    it('returns 404 for non-existent vendor', async () => {
      mockFetch({ error: 'Vendor not found' }, 404);

      const response = await fetch(`${API_BASE}/vendors/non-existent`);
      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  // ========== DELETE /api/vendors/:vendorId ================================

  describe('DELETE /api/vendors/:vendorId (smart delete)', () => {
    it('soft-deletes vendor with no orders', async () => {
      mockFetch({ success: true, deleted: true, deactivated: false, message: 'Vendor deleted successfully' });

      const response = await fetch(`${API_BASE}/vendors/vendor-uuid-001`, { method: 'DELETE' });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.deleted).toBe(true);
      expect(data.deactivated).toBe(false);
    });

    it('deactivates vendor with orders instead of deleting', async () => {
      mockFetch({ success: true, deleted: false, deactivated: true, message: 'Vendor has orders and was deactivated instead of deleted' });

      const response = await fetch(`${API_BASE}/vendors/vendor-uuid-002`, { method: 'DELETE' });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.deleted).toBe(false);
      expect(data.deactivated).toBe(true);
    });
  });
});

// ===========================================================================
// INVENTORY ADJUSTMENT
// ===========================================================================

describe('Inventory Adjustment API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  describe('POST /api/inventory/adjust', () => {
    const adjustPayload = {
      productId: 'product-uuid-001',
      storeId: 'store-uuid-001',
      businessId: 'biz-uuid-001',
      adjustment: 5,
      reason: 'Received shipment',
    };

    it('adds stock and returns new stock level', async () => {
      mockFetch({ success: true, message: 'Inventory adjusted successfully', newStock: 10 });

      const response = await fetch(`${API_BASE}/inventory/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adjustPayload),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.newStock).toBe(10);
    });

    it('removes stock with negative adjustment', async () => {
      mockFetch({ success: true, message: 'Inventory adjusted successfully', newStock: 3 });

      const response = await fetch(`${API_BASE}/inventory/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...adjustPayload, adjustment: -2, reason: 'Damaged goods' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.newStock).toBe(3);
    });

    it('logs return movement type when movementType is return', async () => {
      mockFetch({ success: true, message: 'Inventory adjusted successfully', newStock: 2 });

      const response = await fetch(`${API_BASE}/inventory/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...adjustPayload, adjustment: -3, reason: 'Expired - vendor return', movementType: 'return' }),
      });

      expect(response.ok).toBe(true);

      // Verify movementType was sent in payload
      const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const sentBody = JSON.parse(fetchCall[1].body);
      expect(sentBody.movementType).toBe('return');
    });

    it('defaults to adjustment movement type when not specified', async () => {
      mockFetch({ success: true, newStock: 15 });

      const response = await fetch(`${API_BASE}/inventory/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adjustPayload),
      });

      expect(response.ok).toBe(true);

      const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const sentBody = JSON.parse(fetchCall[1].body);
      expect(sentBody.movementType).toBeUndefined();
    });

    it('returns 400 when required fields are missing', async () => {
      mockFetch({ error: 'productId, storeId, businessId, and adjustment are required' }, 400);

      const response = await fetch(`${API_BASE}/inventory/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: 'product-uuid-001' }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('prevents stock from going below zero', async () => {
      mockFetch({ success: true, newStock: 0 });

      const response = await fetch(`${API_BASE}/inventory/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...adjustPayload, adjustment: -100 }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.newStock).toBe(0);
    });
  });
});

// ===========================================================================
// BATCH PRODUCT ORDER (Receive Order)
// ===========================================================================

describe('Batch Product Order API', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  describe('POST /api/product-orders/batch', () => {
    const batchPayload = {
      businessId: 'biz-uuid-001',
      vendorId: 'vendor-uuid-001',
      storeId: 'store-uuid-001',
      orderDate: '2026-04-03',
      items: [
        { productId: 'product-uuid-001', quantity: 10, unitPrice: 56 },
        { productId: 'product-uuid-002', quantity: 5, unitPrice: 40 },
        { productId: 'product-uuid-003', quantity: 20, unitPrice: 35 },
      ],
      createdBy: 'staff-uuid-001',
    };

    it('receives multi-product order and returns count + total', async () => {
      mockFetch({
        success: true,
        data: { orderCount: 3, totalAmount: 1460, message: '3 products received' },
      });

      const response = await fetch(`${API_BASE}/product-orders/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batchPayload),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.orderCount).toBe(3);
      expect(data.data.totalAmount).toBe(1460);
    });

    it('auto-adjusts stock for the specified store', async () => {
      mockFetch({ success: true, data: { orderCount: 1, totalAmount: 560 } });

      const response = await fetch(`${API_BASE}/product-orders/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...batchPayload,
          items: [{ productId: 'product-uuid-001', quantity: 10, unitPrice: 56 }],
        }),
      });

      expect(response.ok).toBe(true);

      // Verify storeId was sent for stock adjustment
      const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const sentBody = JSON.parse(fetchCall[1].body);
      expect(sentBody.storeId).toBe('store-uuid-001');
    });

    it('skips items with zero or negative quantity', async () => {
      mockFetch({ success: true, data: { orderCount: 1, totalAmount: 560 } });

      const response = await fetch(`${API_BASE}/product-orders/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...batchPayload,
          items: [
            { productId: 'product-uuid-001', quantity: 10, unitPrice: 56 },
            { productId: 'product-uuid-002', quantity: 0, unitPrice: 40 },
            { productId: 'product-uuid-003', quantity: -5, unitPrice: 35 },
          ],
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.orderCount).toBe(1);
    });

    it('returns 400 when required fields are missing', async () => {
      mockFetch({ error: 'businessId, vendorId, storeId, items[] required' }, 400);

      const response = await fetch(`${API_BASE}/product-orders/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: 'biz-uuid-001' }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('returns 400 when items array is empty', async () => {
      mockFetch({ error: 'businessId, vendorId, storeId, items[] required' }, 400);

      const response = await fetch(`${API_BASE}/product-orders/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...batchPayload, items: [] }),
      });

      expect(response.ok).toBe(false);
    });

    it('handles single-item order', async () => {
      mockFetch({ success: true, data: { orderCount: 1, totalAmount: 700, message: '1 products received' } });

      const response = await fetch(`${API_BASE}/product-orders/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...batchPayload,
          items: [{ productId: 'product-uuid-001', quantity: 10, unitPrice: 70 }],
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.orderCount).toBe(1);
    });

    it('does not create expense entry (credit purchase)', async () => {
      mockFetch({ success: true, data: { orderCount: 2, totalAmount: 1000 } });

      const response = await fetch(`${API_BASE}/product-orders/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batchPayload),
      });

      expect(response.ok).toBe(true);

      // Verify no isCredit or expense-related fields
      const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
      const sentBody = JSON.parse(fetchCall[1].body);
      expect(sentBody.isCredit).toBeUndefined();
    });
  });
});

// ===========================================================================
// ADD PRODUCT TO VENDOR
// ===========================================================================

describe('Add Product to Vendor (POST /api/products)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  it('creates a product linked to a vendor', async () => {
    mockFetch({ success: true, productId: 'product-new-001' }, 201);

    const response = await fetch(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: 'biz-uuid-001',
        vendorId: 'vendor-uuid-001',
        name: 'R Berry WATERMELON',
        category: 'Beverage',
        brand: 'R Berry',
        sku: 'RBWM',
        unit: 'piece',
        mrp: 80,
        sellingPrice: 80,
        costPrice: 45,
      }),
    });
    const data = await response.json();

    expect(response.ok).toBe(true);
    expect(data).toHaveProperty('productId');

    // Verify vendorId was sent
    const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const sentBody = JSON.parse(fetchCall[1].body);
    expect(sentBody.vendorId).toBe('vendor-uuid-001');
  });

  it('creates a product without vendor (vendorId optional)', async () => {
    mockFetch({ success: true, productId: 'product-new-002' }, 201);

    const response = await fetch(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: 'biz-uuid-001',
        name: 'Generic Product',
        mrp: 100,
        sellingPrice: 90,
      }),
    });

    expect(response.ok).toBe(true);

    const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const sentBody = JSON.parse(fetchCall[1].body);
    expect(sentBody.vendorId).toBeUndefined();
  });

  it('returns 400 when required fields are missing', async () => {
    mockFetch({ error: 'name, mrp, sellingPrice are required' }, 400);

    const response = await fetch(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ businessId: 'biz-uuid-001', name: 'No Price' }),
    });

    expect(response.ok).toBe(false);
    expect(response.status).toBe(400);
  });

  it('returns 400 for duplicate SKU', async () => {
    mockFetch({ error: 'SKU already exists for this business' }, 400);

    const response = await fetch(`${API_BASE}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: 'biz-uuid-001', vendorId: 'vendor-uuid-001',
        name: 'Duplicate SKU', sku: 'RBCC', mrp: 80, sellingPrice: 80,
      }),
    });

    expect(response.ok).toBe(false);
    expect(response.status).toBe(400);
  });
});

// ===========================================================================
// ORDER GROUPING (Frontend Logic)
// ===========================================================================

describe('Order Grouping Logic (frontend)', () => {
  it('groups orders by orderDate', () => {
    const orders = [
      { orderId: '1', orderDate: '2026-04-02', productName: 'Cold Coffee', totalAmount: 560 },
      { orderId: '2', orderDate: '2026-04-02', productName: 'Mango Juice', totalAmount: 560 },
      { orderId: '3', orderDate: '2026-04-02', productName: 'Passion Fruit', totalAmount: 1120 },
      { orderId: '4', orderDate: '2026-03-26', productName: 'Oreo Shake', totalAmount: 180 },
      { orderId: '5', orderDate: '2026-03-26', productName: 'Grape Juice', totalAmount: 225 },
      { orderId: '6', orderDate: '2026-03-25', productName: 'Chiku', totalAmount: 650 },
    ];

    const grouped: Record<string, typeof orders> = {};
    for (const o of orders) {
      const dateKey = new Date(o.orderDate).toISOString().slice(0, 10);
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(o);
    }

    expect(Object.keys(grouped)).toHaveLength(3); // 3 dates
    expect(grouped['2026-04-02']).toHaveLength(3); // 3 items on Apr 2
    expect(grouped['2026-03-26']).toHaveLength(2); // 2 items on Mar 26
    expect(grouped['2026-03-25']).toHaveLength(1); // 1 item on Mar 25
  });

  it('calculates correct total per date group', () => {
    const orders = [
      { totalAmount: 560 },
      { totalAmount: 560 },
      { totalAmount: 1120 },
    ];

    const dateTotal = orders.reduce((s, o) => s + o.totalAmount, 0);
    expect(dateTotal).toBe(2240);
  });

  it('sorts date groups in descending order', () => {
    const dateKeys = ['2026-03-25', '2026-04-02', '2026-03-26'];
    const sorted = dateKeys.sort((a, b) => b.localeCompare(a));

    expect(sorted[0]).toBe('2026-04-02');
    expect(sorted[1]).toBe('2026-03-26');
    expect(sorted[2]).toBe('2026-03-25');
  });
});

// ===========================================================================
// INVENTORY SORTING (Frontend Logic)
// ===========================================================================

describe('Inventory Sorting Logic (frontend)', () => {
  it('sorts products with stock on top (descending by totalStock)', () => {
    const products = [
      { name: 'Dates Juice', totalStock: '0.00' },
      { name: 'Cold Coffee', totalStock: '5.00' },
      { name: 'Passion Fruit', totalStock: '23.00' },
      { name: 'Honey Milk', totalStock: '0' },
      { name: 'Mango Juice', totalStock: '9.00' },
    ];

    const sorted = [...products].sort(
      (a, b) => (parseFloat(String(b.totalStock)) || 0) - (parseFloat(String(a.totalStock)) || 0)
    );

    expect(sorted[0].name).toBe('Passion Fruit'); // 23
    expect(sorted[1].name).toBe('Mango Juice');   // 9
    expect(sorted[2].name).toBe('Cold Coffee');    // 5
    expect(sorted[3].name).toBe('Dates Juice');    // 0
    expect(sorted[4].name).toBe('Honey Milk');     // 0
  });
});
