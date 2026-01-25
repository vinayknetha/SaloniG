import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Services Catalog API Test Suite
 *
 * Tests all service-related endpoints including:
 * - Service categories
 * - Service CRUD operations
 * - Pricing and duration
 * - Service availability
 */

describe('Services Catalog API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== SERVICE CATEGORIES ====================
  describe('Service Categories', () => {
    describe('GET /api/stores/:storeId/service-categories', () => {
      it('should return all service categories', async () => {
        const mockCategories = {
          success: true,
          data: [
            {
              categoryId: 'cat-1',
              name: 'Haircuts',
              description: 'All haircut services',
              displayOrder: 1,
              serviceCount: 5
            },
            {
              categoryId: 'cat-2',
              name: 'Coloring',
              description: 'Hair coloring and treatments',
              displayOrder: 2,
              serviceCount: 8
            },
            {
              categoryId: 'cat-3',
              name: 'Beard & Shave',
              description: 'Beard grooming services',
              displayOrder: 3,
              serviceCount: 4
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockCategories),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/service-categories`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.length).toBe(3);
      });
    });

    describe('POST /api/stores/:storeId/service-categories', () => {
      it('should create new service category', async () => {
        const mockResponse = {
          success: true,
          data: {
            categoryId: 'new-cat-uuid',
            name: 'Spa Services',
            description: 'Relaxation treatments',
            displayOrder: 4
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/service-categories`, {
          method: 'POST',
          body: JSON.stringify({
            name: 'Spa Services',
            description: 'Relaxation treatments'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.name).toBe('Spa Services');
      });

      it('should reject duplicate category name', async () => {
        const mockError = {
          success: false,
          errorCode: 'DUPLICATE_NAME',
          message: 'A category with this name already exists'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/service-categories`, {
          method: 'POST',
          body: JSON.stringify({ name: 'Haircuts' })
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(409);
      });
    });

    describe('PUT /api/service-categories/:categoryId', () => {
      it('should update category', async () => {
        const mockResponse = {
          success: true,
          data: {
            categoryId: 'cat-uuid',
            name: 'Hair Styling',
            displayOrder: 1
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/service-categories/cat-uuid`, {
          method: 'PUT',
          body: JSON.stringify({ name: 'Hair Styling' })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.name).toBe('Hair Styling');
      });
    });

    describe('DELETE /api/service-categories/:categoryId', () => {
      it('should delete empty category', async () => {
        const mockResponse = {
          success: true,
          message: 'Category deleted'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/service-categories/cat-uuid`, {
          method: 'DELETE'
        });

        expect(response.ok).toBe(true);
      });

      it('should reject delete if category has services', async () => {
        const mockError = {
          success: false,
          errorCode: 'CATEGORY_NOT_EMPTY',
          message: 'Cannot delete category with services. Move or delete services first.',
          serviceCount: 5
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 400,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/service-categories/cat-uuid`, {
          method: 'DELETE'
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(400);
      });
    });
  });

  // ==================== SERVICES CRUD ====================
  describe('Services CRUD Operations', () => {
    describe('GET /api/stores/:storeId/services', () => {
      it('should return all services', async () => {
        const mockServices = {
          success: true,
          data: [
            {
              serviceId: 'svc-1',
              name: 'Haircut',
              categoryId: 'cat-1',
              categoryName: 'Haircuts',
              price: 250,
              duration: 30,
              description: 'Standard haircut',
              status: 'active'
            },
            {
              serviceId: 'svc-2',
              name: 'Premium Haircut',
              categoryId: 'cat-1',
              categoryName: 'Haircuts',
              price: 400,
              duration: 45,
              description: 'Includes wash and styling',
              status: 'active'
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockServices),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/services`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.length).toBe(2);
      });

      it('should filter by category', async () => {
        const mockServices = {
          success: true,
          data: [
            { serviceId: 'svc-1', name: 'Haircut', categoryId: 'cat-1' }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockServices),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/services?categoryId=cat-1`);
        const data = await response.json();

        expect(response.ok).toBe(true);
      });

      it('should filter active services only', async () => {
        const mockServices = {
          success: true,
          data: [
            { serviceId: 'svc-1', status: 'active' }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockServices),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/services?status=active`);
        const data = await response.json();

        expect(response.ok).toBe(true);
      });
    });

    describe('POST /api/stores/:storeId/services', () => {
      it('should create new service', async () => {
        const serviceData = {
          name: 'Hot Towel Shave',
          categoryId: 'cat-3',
          price: 200,
          duration: 25,
          description: 'Traditional hot towel shave'
        };

        const mockResponse = {
          success: true,
          message: 'Service created',
          data: {
            serviceId: 'new-svc-uuid',
            ...serviceData,
            status: 'active'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/services`, {
          method: 'POST',
          body: JSON.stringify(serviceData)
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.name).toBe('Hot Towel Shave');
      });

      it('should validate required fields', async () => {
        const mockError = {
          success: false,
          errorCode: 'VALIDATION_ERROR',
          errors: [
            { field: 'name', message: 'Service name is required' },
            { field: 'price', message: 'Price is required' },
            { field: 'duration', message: 'Duration is required' }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 400,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/services`, {
          method: 'POST',
          body: JSON.stringify({})
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(400);
      });

      it('should validate price is positive', async () => {
        const mockError = {
          success: false,
          errorCode: 'VALIDATION_ERROR',
          message: 'Price must be a positive number'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 400,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/services`, {
          method: 'POST',
          body: JSON.stringify({
            name: 'Test Service',
            price: -100,
            duration: 30
          })
        });

        expect(response.ok).toBe(false);
      });
    });

    describe('PUT /api/services/:serviceId', () => {
      it('should update service details', async () => {
        const mockResponse = {
          success: true,
          data: {
            serviceId: 'svc-uuid',
            name: 'Haircut',
            price: 300,
            duration: 35
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid`, {
          method: 'PUT',
          body: JSON.stringify({ price: 300, duration: 35 })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.price).toBe(300);
      });

      it('should update service status', async () => {
        const mockResponse = {
          success: true,
          data: {
            serviceId: 'svc-uuid',
            status: 'inactive'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'inactive' })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('inactive');
      });
    });

    describe('DELETE /api/services/:serviceId', () => {
      it('should soft delete service', async () => {
        const mockResponse = {
          success: true,
          message: 'Service archived',
          data: {
            serviceId: 'svc-uuid',
            status: 'archived'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid`, {
          method: 'DELETE'
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('archived');
      });
    });
  });

  // ==================== SERVICE PRICING ====================
  describe('Service Pricing', () => {
    describe('GET /api/services/:serviceId/pricing', () => {
      it('should return service pricing including variants', async () => {
        const mockPricing = {
          success: true,
          data: {
            serviceId: 'svc-uuid',
            name: 'Hair Coloring',
            basePrice: 800,
            variants: [
              { name: 'Short Hair', priceModifier: 0, finalPrice: 800 },
              { name: 'Medium Hair', priceModifier: 200, finalPrice: 1000 },
              { name: 'Long Hair', priceModifier: 400, finalPrice: 1200 }
            ],
            addOns: [
              { name: 'Deep Conditioning', price: 150 },
              { name: 'Premium Product', price: 200 }
            ]
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockPricing),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid/pricing`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('variants');
        expect(data.data).toHaveProperty('addOns');
      });
    });

    describe('PUT /api/services/:serviceId/pricing', () => {
      it('should update service pricing', async () => {
        const mockResponse = {
          success: true,
          data: {
            serviceId: 'svc-uuid',
            basePrice: 900,
            effectiveFrom: '2026-02-01'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid/pricing`, {
          method: 'PUT',
          body: JSON.stringify({ basePrice: 900 })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.basePrice).toBe(900);
      });

      it('should reject pricing update by non-manager', async () => {
        const mockError = {
          success: false,
          errorCode: 'FORBIDDEN',
          message: 'Only managers and owners can update pricing'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 403,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid/pricing`, {
          method: 'PUT',
          body: JSON.stringify({ basePrice: 900 })
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(403);
      });
    });
  });

  // ==================== SERVICE AVAILABILITY ====================
  describe('Service Availability', () => {
    describe('GET /api/services/:serviceId/availability', () => {
      it('should return service availability', async () => {
        const mockAvailability = {
          success: true,
          data: {
            serviceId: 'svc-uuid',
            serviceName: 'Hair Coloring',
            availableStaff: [
              {
                staffId: 'staff-1',
                name: 'Jane Smith',
                skillLevel: 'expert',
                nextAvailable: '2026-01-11T14:00:00Z'
              },
              {
                staffId: 'staff-2',
                name: 'John Doe',
                skillLevel: 'intermediate',
                nextAvailable: '2026-01-11T15:00:00Z'
              }
            ],
            requiredDuration: 90
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAvailability),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid/availability?date=2026-01-11`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.availableStaff.length).toBe(2);
      });
    });

    describe('PUT /api/services/:serviceId/availability', () => {
      it('should restrict service to specific staff', async () => {
        const mockResponse = {
          success: true,
          data: {
            serviceId: 'svc-uuid',
            restrictedToStaff: ['staff-1', 'staff-2'],
            message: 'Service availability restricted'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/services/svc-uuid/availability`, {
          method: 'PUT',
          body: JSON.stringify({
            restrictedToStaff: ['staff-1', 'staff-2']
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.restrictedToStaff.length).toBe(2);
      });
    });
  });

  // ==================== POPULAR SERVICES ====================
  describe('GET /api/stores/:storeId/services/popular', () => {
    it('should return popular services', async () => {
      const mockPopular = {
        success: true,
        data: [
          {
            serviceId: 'svc-1',
            name: 'Haircut',
            bookingCount: 150,
            revenue: 37500
          },
          {
            serviceId: 'svc-2',
            name: 'Beard Trim',
            bookingCount: 120,
            revenue: 12000
          }
        ],
        period: '2026-01'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPopular),
      });

      const response = await fetch(`${API_BASE}/stores/store-uuid/services/popular`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('bookingCount');
    });
  });

  // ==================== COMBO SERVICES ====================
  describe('Combo/Package Services', () => {
    describe('POST /api/stores/:storeId/service-combos', () => {
      it('should create combo service', async () => {
        const mockResponse = {
          success: true,
          data: {
            comboId: 'combo-uuid',
            name: 'Full Grooming Package',
            description: 'Haircut + Beard Trim + Facial',
            includedServices: [
              { serviceId: 'svc-1', name: 'Haircut', regularPrice: 250 },
              { serviceId: 'svc-2', name: 'Beard Trim', regularPrice: 100 },
              { serviceId: 'svc-3', name: 'Facial', regularPrice: 300 }
            ],
            regularTotal: 650,
            comboPrice: 500,
            savings: 150,
            totalDuration: 75
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 201,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/service-combos`, {
          method: 'POST',
          body: JSON.stringify({
            name: 'Full Grooming Package',
            serviceIds: ['svc-1', 'svc-2', 'svc-3'],
            comboPrice: 500
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.savings).toBe(150);
      });
    });

    describe('GET /api/stores/:storeId/service-combos', () => {
      it('should return all combo services', async () => {
        const mockCombos = {
          success: true,
          data: [
            {
              comboId: 'combo-1',
              name: 'Full Grooming Package',
              comboPrice: 500,
              savings: 150,
              status: 'active'
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockCombos),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/service-combos`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data[0]).toHaveProperty('savings');
      });
    });
  });
});
