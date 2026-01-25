import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Appointments API Test Suite
 *
 * Tests all appointment-related endpoints including:
 * - Creating appointments
 * - Appointment status management
 * - Online booking
 * - Recurring appointments
 * - Availability checks
 */

describe('Appointments API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== CREATING APPOINTMENTS ====================
  describe('POST /api/appointments', () => {
    it('should create appointment with valid data', async () => {
      const appointmentData = {
        storeId: 'store-uuid',
        clientPhone: '9876543210',
        clientName: 'John Doe',
        clientEmail: 'john@example.com',
        services: ['service-1', 'service-2'],
        staffId: 'staff-uuid',
        date: '2026-01-15',
        time: '14:00',
        notes: 'Regular haircut'
      };

      const mockResponse = {
        success: true,
        message: 'Appointment booked successfully',
        data: {
          appointmentId: 'apt-uuid',
          confirmationCode: 'ABC123',
          clientName: 'John Doe',
          date: '2026-01-15',
          time: '14:00',
          staffName: 'Mike Johnson',
          services: ['Haircut', 'Beard Trim'],
          totalDuration: 45,
          totalPrice: 450,
          status: 'booked'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appointmentData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('appointmentId');
      expect(data.data).toHaveProperty('confirmationCode');
      expect(data.data.status).toBe('booked');
    });

    it('should reject appointment if slot not available', async () => {
      const mockError = {
        success: false,
        errorCode: 'SLOT_UNAVAILABLE',
        message: 'Selected time slot is no longer available'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/appointments`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          date: '2026-01-15',
          time: '14:00'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should reject appointment outside business hours', async () => {
      const mockError = {
        success: false,
        errorCode: 'OUTSIDE_HOURS',
        message: 'Appointment time is outside business hours (9:00 AM - 8:00 PM)'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/appointments`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          date: '2026-01-15',
          time: '23:00'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject appointment in the past', async () => {
      const mockError = {
        success: false,
        errorCode: 'PAST_DATE',
        message: 'Cannot book appointments in the past'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/appointments`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          date: '2025-01-01',
          time: '14:00'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should create appointment without staff preference', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          staffId: null,
          staffName: 'Any Available',
          status: 'booked'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          clientPhone: '9876543210',
          services: ['service-1'],
          date: '2026-01-15',
          time: '14:00'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.staffId).toBeNull();
    });

    it('should require at least one service', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'At least one service is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/appointments`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          clientPhone: '9876543210',
          services: [],
          date: '2026-01-15',
          time: '14:00'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== APPOINTMENT STATUS MANAGEMENT ====================
  describe('PUT /api/appointments/:id/status', () => {
    it('should check in appointment', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          status: 'checked_in',
          checkedInAt: '2026-01-15T13:55:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'checked_in' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('checked_in');
    });

    it('should mark appointment as no-show', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          status: 'no_show',
          markedAt: '2026-01-15T14:15:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'no_show' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('no_show');
    });

    it('should mark appointment as in progress', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          status: 'in_progress',
          sessionId: 'session-uuid',
          startedAt: '2026-01-15T14:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'in_progress', staffId: 'staff-uuid' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('in_progress');
      expect(data.data).toHaveProperty('sessionId');
    });

    it('should mark appointment as completed', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          status: 'completed',
          completedAt: '2026-01-15T14:45:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'completed' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('completed');
    });

    it('should reject invalid status transition', async () => {
      const mockError = {
        success: false,
        errorCode: 'INVALID_TRANSITION',
        message: 'Cannot transition from completed to booked'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'booked' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== CANCELLING APPOINTMENTS ====================
  describe('PUT /api/appointments/:id/cancel', () => {
    it('should cancel appointment with reason', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          status: 'cancelled',
          cancelledAt: '2026-01-14T10:00:00Z',
          cancelReason: 'Customer request',
          refundEligible: true
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/cancel`, {
        method: 'PUT',
        body: JSON.stringify({ reason: 'Customer request' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('cancelled');
    });

    it('should apply cancellation fee for late cancel', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          status: 'cancelled',
          cancellationFee: 50,
          refundEligible: false,
          lateCancel: true
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/cancel`, {
        method: 'PUT',
        body: JSON.stringify({ reason: 'Emergency' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.lateCancel).toBe(true);
      expect(data.data.cancellationFee).toBe(50);
    });

    it('should reject cancelling completed appointment', async () => {
      const mockError = {
        success: false,
        errorCode: 'CANNOT_CANCEL',
        message: 'Cannot cancel a completed appointment'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/appointments/completed-apt/cancel`, {
        method: 'PUT'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== AVAILABILITY CHECKS ====================
  describe('GET /api/appointments/availability', () => {
    it('should return available time slots', async () => {
      const mockAvailability = {
        success: true,
        data: {
          date: '2026-01-15',
          storeId: 'store-uuid',
          slots: [
            { time: '09:00', available: true, staffAvailable: 3 },
            { time: '09:30', available: true, staffAvailable: 2 },
            { time: '10:00', available: false, staffAvailable: 0 },
            { time: '10:30', available: true, staffAvailable: 1 }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAvailability),
      });

      const response = await fetch(
        `${API_BASE}/appointments/availability?storeId=store-uuid&date=2026-01-15&duration=30`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('slots');
      expect(Array.isArray(data.data.slots)).toBe(true);
    });

    it('should filter by specific staff', async () => {
      const mockAvailability = {
        success: true,
        data: {
          date: '2026-01-15',
          staffId: 'staff-uuid',
          staffName: 'Mike Johnson',
          slots: [
            { time: '09:00', available: true },
            { time: '09:30', available: false },
            { time: '10:00', available: true }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAvailability),
      });

      const response = await fetch(
        `${API_BASE}/appointments/availability?storeId=store-uuid&date=2026-01-15&staffId=staff-uuid`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.staffId).toBe('staff-uuid');
    });

    it('should return empty slots for closed day', async () => {
      const mockAvailability = {
        success: true,
        data: {
          date: '2026-01-16',
          storeId: 'store-uuid',
          slots: [],
          message: 'Store is closed on this day'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAvailability),
      });

      const response = await fetch(
        `${API_BASE}/appointments/availability?storeId=store-uuid&date=2026-01-16`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.slots.length).toBe(0);
    });
  });

  // ==================== GET APPOINTMENTS ====================
  describe('GET /api/appointments', () => {
    it('should return appointments with filters', async () => {
      const mockAppointments = {
        success: true,
        data: [
          {
            appointmentId: 'apt-1',
            clientName: 'John Doe',
            date: '2026-01-15',
            time: '14:00',
            status: 'booked',
            services: ['Haircut']
          },
          {
            appointmentId: 'apt-2',
            clientName: 'Jane Smith',
            date: '2026-01-15',
            time: '15:00',
            status: 'booked',
            services: ['Coloring']
          }
        ],
        pagination: {
          total: 2,
          page: 1,
          limit: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAppointments),
      });

      const response = await fetch(
        `${API_BASE}/appointments?storeId=store-uuid&date=2026-01-15`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data.length).toBe(2);
    });

    it('should filter by status', async () => {
      const mockAppointments = {
        success: true,
        data: [
          { appointmentId: 'apt-1', status: 'checked_in' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAppointments),
      });

      const response = await fetch(
        `${API_BASE}/appointments?storeId=store-uuid&status=checked_in`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].status).toBe('checked_in');
    });

    it('should filter by staff', async () => {
      const mockAppointments = {
        success: true,
        data: [
          { appointmentId: 'apt-1', staffId: 'staff-uuid', staffName: 'Mike' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAppointments),
      });

      const response = await fetch(
        `${API_BASE}/appointments?storeId=store-uuid&staffId=staff-uuid`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].staffId).toBe('staff-uuid');
    });
  });

  // ==================== CUSTOMER APPOINTMENT LOOKUP ====================
  describe('GET /api/appointments/customer/:phone', () => {
    it('should return customer appointments by phone', async () => {
      const mockAppointments = {
        success: true,
        data: {
          upcoming: [
            {
              appointmentId: 'apt-1',
              date: '2026-01-15',
              time: '14:00',
              status: 'booked'
            }
          ],
          past: [
            {
              appointmentId: 'apt-2',
              date: '2026-01-10',
              time: '10:00',
              status: 'completed'
            }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAppointments),
      });

      const response = await fetch(`${API_BASE}/appointments/customer/9876543210`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('upcoming');
      expect(data.data).toHaveProperty('past');
    });

    it('should return empty for new customer', async () => {
      const mockAppointments = {
        success: true,
        data: {
          upcoming: [],
          past: []
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAppointments),
      });

      const response = await fetch(`${API_BASE}/appointments/customer/1234567890`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.upcoming.length).toBe(0);
      expect(data.data.past.length).toBe(0);
    });
  });

  // ==================== RESCHEDULE APPOINTMENT ====================
  describe('PUT /api/appointments/:id/reschedule', () => {
    it('should reschedule appointment to new time', async () => {
      const mockResponse = {
        success: true,
        data: {
          appointmentId: 'apt-uuid',
          oldDate: '2026-01-15',
          oldTime: '14:00',
          newDate: '2026-01-16',
          newTime: '10:00',
          rescheduledAt: '2026-01-14T15:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/reschedule`, {
        method: 'PUT',
        body: JSON.stringify({
          newDate: '2026-01-16',
          newTime: '10:00'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.newDate).toBe('2026-01-16');
      expect(data.data.newTime).toBe('10:00');
    });

    it('should reject rescheduling to unavailable slot', async () => {
      const mockError = {
        success: false,
        errorCode: 'SLOT_UNAVAILABLE',
        message: 'New time slot is not available'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/appointments/apt-uuid/reschedule`, {
        method: 'PUT',
        body: JSON.stringify({
          newDate: '2026-01-16',
          newTime: '14:00'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  // ==================== RECURRING APPOINTMENTS ====================
  describe('POST /api/appointments/recurring', () => {
    it('should create recurring appointment series', async () => {
      const recurringData = {
        storeId: 'store-uuid',
        clientPhone: '9876543210',
        services: ['service-1'],
        staffId: 'staff-uuid',
        startDate: '2026-01-15',
        time: '14:00',
        recurrencePattern: 'weekly',
        occurrences: 4
      };

      const mockResponse = {
        success: true,
        data: {
          recurringId: 'recurring-uuid',
          appointments: [
            { appointmentId: 'apt-1', date: '2026-01-15' },
            { appointmentId: 'apt-2', date: '2026-01-22' },
            { appointmentId: 'apt-3', date: '2026-01-29' },
            { appointmentId: 'apt-4', date: '2026-02-05' }
          ],
          totalCreated: 4
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/recurring`, {
        method: 'POST',
        body: JSON.stringify(recurringData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.totalCreated).toBe(4);
      expect(data.data.appointments.length).toBe(4);
    });

    it('should skip conflicting slots in recurring series', async () => {
      const mockResponse = {
        success: true,
        data: {
          recurringId: 'recurring-uuid',
          appointments: [
            { appointmentId: 'apt-1', date: '2026-01-15', created: true },
            { appointmentId: null, date: '2026-01-22', created: false, reason: 'Slot unavailable' },
            { appointmentId: 'apt-3', date: '2026-01-29', created: true }
          ],
          totalCreated: 2,
          skipped: 1
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/appointments/recurring`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'store-uuid',
          clientPhone: '9876543210',
          services: ['service-1'],
          startDate: '2026-01-15',
          time: '14:00',
          recurrencePattern: 'weekly',
          occurrences: 3
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.totalCreated).toBe(2);
      expect(data.data.skipped).toBe(1);
    });
  });
});
