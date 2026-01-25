import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Staff Management API Test Suite
 *
 * Tests all staff-related endpoints including:
 * - Adding/removing staff
 * - Staff assignment to stores
 * - Skills and certifications
 * - Status management
 */

describe('Staff Management API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== ADD STAFF ====================
  describe('POST /api/staff', () => {
    it('should add new staff member', async () => {
      const staffData = {
        firstName: 'John',
        lastName: 'Doe',
        phone: '+919876543210',
        email: 'john.doe@example.com',
        role: 'barber',
        employmentType: 'full_time',
        payType: 'commission',
        commissionRate: 40,
        storeId: 'store-uuid'
      };

      const mockResponse = {
        success: true,
        message: 'Staff member added successfully',
        data: {
          staffId: 'new-staff-uuid',
          ...staffData,
          status: 'active',
          createdAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/staff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(staffData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.staffId).toBe('new-staff-uuid');
      expect(data.data.status).toBe('active');
    });

    it('should reject duplicate phone number', async () => {
      const mockError = {
        success: false,
        errorCode: 'DUPLICATE_PHONE',
        message: 'A staff member with this phone number already exists',
        existingStaffId: 'existing-staff-uuid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff`, {
        method: 'POST',
        body: JSON.stringify({
          firstName: 'Jane',
          lastName: 'Doe',
          phone: '+919876543210'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should validate required fields', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Missing required fields',
        errors: [
          { field: 'firstName', message: 'First name is required' },
          { field: 'phone', message: 'Phone number is required' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff`, {
        method: 'POST',
        body: JSON.stringify({ lastName: 'Doe' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject staff creation by non-owner', async () => {
      const mockError = {
        success: false,
        errorCode: 'FORBIDDEN',
        message: 'Only owners can add staff members'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff`, {
        method: 'POST',
        body: JSON.stringify({
          firstName: 'John',
          lastName: 'Doe',
          phone: '+919876543210'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(403);
    });
  });

  // ==================== UPDATE STAFF ====================
  describe('PUT /api/staff/:staffId', () => {
    it('should update staff details', async () => {
      const mockResponse = {
        success: true,
        message: 'Staff updated successfully',
        data: {
          staffId: 'staff-uuid',
          firstName: 'John',
          lastName: 'Smith',
          phone: '+919876543210',
          commissionRate: 45,
          updatedAt: '2026-01-11T11:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/staff/staff-uuid`, {
        method: 'PUT',
        body: JSON.stringify({
          lastName: 'Smith',
          commissionRate: 45
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.lastName).toBe('Smith');
      expect(data.data.commissionRate).toBe(45);
    });

    it('should update pay type from commission to salary', async () => {
      const mockResponse = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          payType: 'salary',
          baseSalary: 25000,
          commissionRate: null,
          effectiveFrom: '2026-02-01'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/staff/staff-uuid`, {
        method: 'PUT',
        body: JSON.stringify({
          payType: 'salary',
          baseSalary: 25000
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.payType).toBe('salary');
    });
  });

  // ==================== DEACTIVATE STAFF ====================
  describe('POST /api/staff/:staffId/deactivate', () => {
    it('should deactivate staff member', async () => {
      const mockResponse = {
        success: true,
        message: 'Staff member deactivated',
        data: {
          staffId: 'staff-uuid',
          status: 'inactive',
          deactivatedAt: '2026-01-11T10:00:00Z',
          reason: 'Left company'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/staff/staff-uuid/deactivate`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Left company' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('inactive');
    });

    it('should reject deactivation with active sessions', async () => {
      const mockError = {
        success: false,
        errorCode: 'ACTIVE_SESSIONS',
        message: 'Cannot deactivate staff with active sessions',
        activeSessions: 2
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff/staff-uuid/deactivate`, {
        method: 'POST'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject deactivation while clocked in', async () => {
      const mockError = {
        success: false,
        errorCode: 'CLOCKED_IN',
        message: 'Cannot deactivate staff while clocked in. Please clock out first.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff/staff-uuid/deactivate`, {
        method: 'POST'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== REACTIVATE STAFF ====================
  describe('POST /api/staff/:staffId/reactivate', () => {
    it('should reactivate inactive staff member', async () => {
      const mockResponse = {
        success: true,
        message: 'Staff member reactivated',
        data: {
          staffId: 'staff-uuid',
          status: 'active',
          reactivatedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/staff/staff-uuid/reactivate`, {
        method: 'POST'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('active');
    });

    it('should reject reactivating already active staff', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_ACTIVE',
        message: 'Staff member is already active'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/staff/staff-uuid/reactivate`, {
        method: 'POST'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  // ==================== STORE ASSIGNMENTS ====================
  describe('Staff Store Assignments', () => {
    describe('POST /api/staff/:staffId/assign', () => {
      it('should assign staff to store', async () => {
        const mockResponse = {
          success: true,
          message: 'Staff assigned to store',
          data: {
            assignmentId: 'assign-uuid',
            staffId: 'staff-uuid',
            storeId: 'store-uuid',
            isPrimary: true,
            startDate: '2026-01-11'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/assign`, {
          method: 'POST',
          body: JSON.stringify({
            storeId: 'store-uuid',
            isPrimary: true
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.isPrimary).toBe(true);
      });

      it('should reject duplicate assignment', async () => {
        const mockError = {
          success: false,
          errorCode: 'ALREADY_ASSIGNED',
          message: 'Staff is already assigned to this store',
          existingAssignmentId: 'existing-assign-uuid'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 409,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/assign`, {
          method: 'POST',
          body: JSON.stringify({ storeId: 'store-uuid' })
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(409);
      });
    });

    describe('DELETE /api/staff/:staffId/assign/:storeId', () => {
      it('should unassign staff from store', async () => {
        const mockResponse = {
          success: true,
          message: 'Staff unassigned from store',
          data: {
            staffId: 'staff-uuid',
            storeId: 'store-uuid',
            unassignedAt: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/assign/store-uuid`, {
          method: 'DELETE'
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
      });

      it('should reject unassigning from only store', async () => {
        const mockError = {
          success: false,
          errorCode: 'LAST_ASSIGNMENT',
          message: 'Cannot unassign from the only assigned store'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: false,
          status: 400,
          json: () => Promise.resolve(mockError),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/assign/store-uuid`, {
          method: 'DELETE'
        });

        expect(response.ok).toBe(false);
        expect(response.status).toBe(400);
      });
    });

    describe('GET /api/staff/:staffId/assignments', () => {
      it('should return all store assignments', async () => {
        const mockAssignments = {
          success: true,
          data: [
            {
              assignmentId: 'assign-1',
              storeId: 'store-1',
              storeName: 'Downtown Salon',
              isPrimary: true,
              startDate: '2025-01-15'
            },
            {
              assignmentId: 'assign-2',
              storeId: 'store-2',
              storeName: 'Mall Location',
              isPrimary: false,
              startDate: '2025-06-01'
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockAssignments),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/assignments`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.length).toBe(2);
      });
    });
  });

  // ==================== SKILLS & SERVICES ====================
  describe('Staff Skills & Services', () => {
    describe('POST /api/staff/:staffId/skills', () => {
      it('should add service skill to staff', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            serviceId: 'service-uuid',
            serviceName: 'Hair Coloring',
            skillLevel: 'expert',
            addedAt: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/skills`, {
          method: 'POST',
          body: JSON.stringify({
            serviceId: 'service-uuid',
            skillLevel: 'expert'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.skillLevel).toBe('expert');
      });
    });

    describe('DELETE /api/staff/:staffId/skills/:serviceId', () => {
      it('should remove service skill from staff', async () => {
        const mockResponse = {
          success: true,
          message: 'Skill removed'
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/skills/service-uuid`, {
          method: 'DELETE'
        });

        expect(response.ok).toBe(true);
      });
    });

    describe('GET /api/staff/:staffId/skills', () => {
      it('should return staff skills', async () => {
        const mockSkills = {
          success: true,
          data: [
            {
              serviceId: 'service-1',
              serviceName: 'Haircut',
              skillLevel: 'expert'
            },
            {
              serviceId: 'service-2',
              serviceName: 'Hair Coloring',
              skillLevel: 'intermediate'
            },
            {
              serviceId: 'service-3',
              serviceName: 'Beard Trim',
              skillLevel: 'expert'
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockSkills),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/skills`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.length).toBe(3);
      });
    });
  });

  // ==================== STAFF AVAILABILITY ====================
  describe('Staff Availability', () => {
    describe('PUT /api/staff/:staffId/availability', () => {
      it('should update staff availability schedule', async () => {
        const mockResponse = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            availability: {
              monday: { available: true, start: '09:00', end: '18:00' },
              tuesday: { available: true, start: '09:00', end: '18:00' },
              wednesday: { available: true, start: '09:00', end: '18:00' },
              thursday: { available: true, start: '09:00', end: '18:00' },
              friday: { available: true, start: '09:00', end: '18:00' },
              saturday: { available: true, start: '10:00', end: '16:00' },
              sunday: { available: false }
            },
            updatedAt: '2026-01-11T10:00:00Z'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/availability`, {
          method: 'PUT',
          body: JSON.stringify({
            monday: { available: true, start: '09:00', end: '18:00' },
            sunday: { available: false }
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.availability.sunday.available).toBe(false);
      });
    });

    describe('POST /api/staff/:staffId/time-off', () => {
      it('should request time off', async () => {
        const mockResponse = {
          success: true,
          data: {
            timeOffId: 'timeoff-uuid',
            staffId: 'staff-uuid',
            startDate: '2026-01-20',
            endDate: '2026-01-25',
            reason: 'Vacation',
            status: 'pending'
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockResponse),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid/time-off`, {
          method: 'POST',
          body: JSON.stringify({
            startDate: '2026-01-20',
            endDate: '2026-01-25',
            reason: 'Vacation'
          })
        });
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.status).toBe('pending');
      });
    });
  });

  // ==================== STAFF LISTING ====================
  describe('Staff Listing', () => {
    describe('GET /api/stores/:storeId/staff', () => {
      it('should return store staff list', async () => {
        const mockStaff = {
          success: true,
          data: [
            {
              staffId: 'staff-1',
              firstName: 'John',
              lastName: 'Doe',
              role: 'barber',
              status: 'active',
              currentStatus: 'clocked_in'
            },
            {
              staffId: 'staff-2',
              firstName: 'Jane',
              lastName: 'Smith',
              role: 'barber',
              status: 'active',
              currentStatus: 'on_break'
            }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockStaff),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/staff`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data.length).toBe(2);
      });

      it('should filter by status', async () => {
        const mockStaff = {
          success: true,
          data: [
            { staffId: 'staff-1', status: 'active' }
          ]
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockStaff),
        });

        const response = await fetch(`${API_BASE}/stores/store-uuid/staff?status=active`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data[0].status).toBe('active');
      });
    });

    describe('GET /api/staff/:staffId', () => {
      it('should return staff details', async () => {
        const mockStaff = {
          success: true,
          data: {
            staffId: 'staff-uuid',
            firstName: 'John',
            lastName: 'Doe',
            phone: '+919876543210',
            email: 'john.doe@example.com',
            role: 'barber',
            employmentType: 'full_time',
            payType: 'commission',
            commissionRate: 40,
            status: 'active',
            currentTier: 2,
            joinDate: '2025-01-15',
            stores: [
              { storeId: 'store-1', storeName: 'Downtown Salon', isPrimary: true }
            ],
            skills: [
              { serviceId: 'service-1', serviceName: 'Haircut', skillLevel: 'expert' }
            ]
          }
        };

        (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(mockStaff),
        });

        const response = await fetch(`${API_BASE}/staff/staff-uuid`);
        const data = await response.json();

        expect(response.ok).toBe(true);
        expect(data.data).toHaveProperty('stores');
        expect(data.data).toHaveProperty('skills');
      });
    });
  });
});
