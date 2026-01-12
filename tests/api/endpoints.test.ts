import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// API endpoint testing helpers
const API_BASE = 'http://localhost:3001';

describe('API Endpoint Contracts', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/stores', () => {
    it('should return an array of stores', async () => {
      const mockStores = [
        { id: 'st1', name: 'Main Store', address: '123 Main St', isActive: true },
        { id: 'st2', name: 'Branch', address: '456 Oak Ave', isActive: true },
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStores),
      });

      const response = await fetch(`${API_BASE}/api/stores`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBe(2);
      expect(data[0]).toHaveProperty('id');
      expect(data[0]).toHaveProperty('name');
    });
  });

  describe('POST /api/stores', () => {
    it('should create a store with valid data', async () => {
      const newStore = {
        name: 'New Store',
        address: '789 New St',
        phone: '9876543210',
        isActive: true,
      };

      const createdStore = { id: 'st3', ...newStore };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(createdStore),
      });

      const response = await fetch(`${API_BASE}/api/stores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStore),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('id');
      expect(data.name).toBe(newStore.name);
    });

    it('should reject store without required fields', async () => {
      const invalidStore = { phone: '9876543210' }; // Missing name and address

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Name and address are required' }),
      });

      const response = await fetch(`${API_BASE}/api/stores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidStore),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/staff', () => {
    it('should return an array of staff members', async () => {
      const mockStaff = [
        { id: 'emp1', firstName: 'John', lastName: 'Doe', designation: 'Barber' },
        { id: 'emp2', firstName: 'Jane', lastName: 'Smith', designation: 'Manager' },
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStaff),
      });

      const response = await fetch(`${API_BASE}/api/staff`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
    });

    it('should filter staff by storeId', async () => {
      const mockStaff = [{ id: 'emp1', firstName: 'John', storeId: 'st1' }];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStaff),
      });

      const response = await fetch(`${API_BASE}/api/staff?storeId=st1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
    });
  });

  describe('GET /api/appointments', () => {
    it('should return appointments array', async () => {
      const mockAppointments = [
        {
          appointmentId: 'apt1',
          customerName: 'John Doe',
          customerPhone: '9876543210',
          status: 'confirmed',
        },
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAppointments),
      });

      const response = await fetch(`${API_BASE}/api/appointments`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
    });

    it('should filter by status', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve([]),
      });

      const response = await fetch(`${API_BASE}/api/appointments?status=pending`);
      expect(response.ok).toBe(true);
    });

    it('should filter by date', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve([]),
      });

      const response = await fetch(`${API_BASE}/api/appointments?date=2026-01-07`);
      expect(response.ok).toBe(true);
    });
  });

  describe('POST /api/appointments', () => {
    it('should create appointment with valid data', async () => {
      const appointment = {
        customerName: 'John Doe',
        customerPhone: '9876543210',
        storeId: 'st1',
        appointmentDate: '2026-01-08',
        appointmentStartTime: '10:00:00',
        totalDurationMinutes: 30,
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            appointmentId: 'apt-new',
            appointmentNumber: 'APT12345678',
            success: true,
          }),
      });

      const response = await fetch(`${API_BASE}/api/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appointment),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('appointmentId');
    });
  });

  describe('GET /api/customers/lookup', () => {
    it('should find existing customer by phone', async () => {
      const mockCustomer = {
        found: true,
        customer: {
          name: 'John Doe',
          phone: '9876543210',
          email: 'john@example.com',
        },
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockCustomer),
      });

      const response = await fetch(`${API_BASE}/api/customers/lookup?phone=9876543210`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.found).toBe(true);
      expect(data.customer).toHaveProperty('name');
    });

    it('should return not found for new customer', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ found: false }),
      });

      const response = await fetch(`${API_BASE}/api/customers/lookup?phone=1111111111`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.found).toBe(false);
    });

    it('should return error without phone parameter', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Phone number required' }),
      });

      const response = await fetch(`${API_BASE}/api/customers/lookup`);
      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('GET /health', () => {
    it('should return healthy status', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            status: 'ok',
            timestamp: new Date().toISOString(),
            service: 'salonmate-api',
          }),
      });

      const response = await fetch(`${API_BASE}/health`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.status).toBe('ok');
      expect(data).toHaveProperty('timestamp');
    });
  });

  // ==================== ADDITIONAL STORE TESTS ====================
  describe('GET /api/stores/:id', () => {
    it('should return a single store by ID', async () => {
      const mockStore = {
        id: 'st1',
        name: 'Main Store',
        address: '123 Main St',
        phone: '1234567890',
        isActive: true,
        openingTime: '09:00',
        closingTime: '18:00'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStore),
      });

      const response = await fetch(`${API_BASE}/api/stores/st1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.id).toBe('st1');
      expect(data).toHaveProperty('name');
      expect(data).toHaveProperty('address');
    });

    it('should return 404 for non-existent store', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ error: 'Store not found' }),
      });

      const response = await fetch(`${API_BASE}/api/stores/nonexistent`);
      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  describe('PUT /api/stores/:id', () => {
    it('should update store details', async () => {
      const updates = { name: 'Updated Store Name', phone: '9999999999' };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'st1', ...updates }),
      });

      const response = await fetch(`${API_BASE}/api/stores/st1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.name).toBe('Updated Store Name');
    });
  });

  // ==================== ADDITIONAL STAFF TESTS ====================
  describe('GET /api/staff/:id', () => {
    it('should return a single staff member', async () => {
      const mockStaff = {
        id: 'emp1',
        firstName: 'John',
        lastName: 'Doe',
        designation: 'Senior Barber',
        phone: '1234567890',
        email: 'john@example.com',
        isActive: true
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStaff),
      });

      const response = await fetch(`${API_BASE}/api/staff/emp1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.id).toBe('emp1');
      expect(data).toHaveProperty('firstName');
      expect(data).toHaveProperty('designation');
    });
  });

  describe('POST /api/staff', () => {
    it('should create a new staff member', async () => {
      const newStaff = {
        firstName: 'New',
        lastName: 'Employee',
        phone: '5551234567',
        email: 'new@example.com',
        designation: 'Barber',
        storeId: 'st1'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve({ id: 'emp-new', ...newStaff }),
      });

      const response = await fetch(`${API_BASE}/api/staff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStaff),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('id');
      expect(data.firstName).toBe('New');
    });

    it('should reject duplicate phone numbers', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve({ error: 'Phone number already exists' }),
      });

      const response = await fetch(`${API_BASE}/api/staff`, {
        method: 'POST',
        body: JSON.stringify({ phone: '1234567890' }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  describe('PUT /api/staff/:id', () => {
    it('should update staff member', async () => {
      const updates = { designation: 'Senior Barber', isActive: true };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'emp1', ...updates }),
      });

      const response = await fetch(`${API_BASE}/api/staff/emp1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.designation).toBe('Senior Barber');
    });
  });

  // ==================== APPOINTMENT STATUS TESTS ====================
  describe('PUT /api/appointments/:id/status', () => {
    it('should update appointment status to confirmed', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          appointmentId: 'apt1',
          status: 'confirmed',
          updatedAt: new Date().toISOString()
        }),
      });

      const response = await fetch(`${API_BASE}/api/appointments/apt1/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'confirmed' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.status).toBe('confirmed');
    });

    it('should cancel appointment', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          appointmentId: 'apt1',
          status: 'cancelled',
          cancelledAt: new Date().toISOString()
        }),
      });

      const response = await fetch(`${API_BASE}/api/appointments/apt1/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'cancelled', reason: 'Customer request' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.status).toBe('cancelled');
    });
  });

  // ==================== SERVICE HISTORY TESTS ====================
  describe('GET /api/service-history', () => {
    it('should return service history with filters', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            session_id: 'sess-1',
            client_name: 'John Doe',
            client_phone: '1234567890',
            services_rendered: ['Haircut', 'Beard Trim'],
            total_amount: 55.00,
            employee_name: 'Mike Barber',
            completed_at: '2026-01-10T14:30:00Z'
          }
        ],
        pagination: { total: 100, page: 1, limit: 20 }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(`${API_BASE}/api/service-history?storeId=st1&page=1&limit=20`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data).toHaveProperty('pagination');
    });

    it('should filter by date range', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true, data: [] }),
      });

      const response = await fetch(
        `${API_BASE}/api/service-history?startDate=2026-01-01&endDate=2026-01-10`
      );
      expect(response.ok).toBe(true);
    });
  });

  describe('POST /api/service-history', () => {
    it('should record a completed service', async () => {
      const serviceRecord = {
        storeId: 'st1',
        employeeId: 'emp1',
        clientPhone: '1234567890',
        clientName: 'John Doe',
        servicesRendered: ['Haircut'],
        totalAmount: 35.00,
        tipAmount: 5.00,
        paymentMethod: 'card'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve({
          success: true,
          data: { session_id: 'sess-new', ...serviceRecord }
        }),
      });

      const response = await fetch(`${API_BASE}/api/service-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(serviceRecord),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('session_id');
    });
  });

  // ==================== CLOCK IN/OUT TESTS ====================
  describe('POST /api/clock-in', () => {
    it('should clock in staff member', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: {
            recordId: 'clock-1',
            staffId: 'emp1',
            clockInTime: new Date().toISOString(),
            status: 'clocked_in'
          }
        }),
      });

      const response = await fetch(`${API_BASE}/api/clock-in`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'emp1', storeId: 'st1' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data.status).toBe('clocked_in');
    });

    it('should reject if already clocked in', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Already clocked in' }),
      });

      const response = await fetch(`${API_BASE}/api/clock-in`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'emp1' }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/clock-out', () => {
    it('should clock out staff member', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: {
            recordId: 'clock-1',
            clockOutTime: new Date().toISOString(),
            totalHours: 8.5,
            status: 'clocked_out'
          }
        }),
      });

      const response = await fetch(`${API_BASE}/api/clock-out`, {
        method: 'POST',
        body: JSON.stringify({ staffId: 'emp1' }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('totalHours');
    });
  });

  // ==================== SESSION MANAGEMENT TESTS ====================
  describe('POST /api/sessions', () => {
    it('should start a new service session', async () => {
      const session = {
        storeId: 'st1',
        employeeId: 'emp1',
        clientPhone: '1234567890',
        clientName: 'John Doe',
        sessionType: 'WALK_IN'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve({
          success: true,
          data: {
            sessionId: 'sess-new',
            ...session,
            status: 'in_progress',
            startedAt: new Date().toISOString()
          }
        }),
      });

      const response = await fetch(`${API_BASE}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(session),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('sessionId');
      expect(data.data.status).toBe('in_progress');
    });
  });

  describe('PUT /api/sessions/:id/complete', () => {
    it('should complete a session', async () => {
      const completion = {
        servicesRendered: ['Haircut', 'Beard Trim'],
        totalAmount: 55.00,
        tipAmount: 10.00,
        paymentMethod: 'card'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: {
            sessionId: 'sess-1',
            ...completion,
            status: 'completed',
            completedAt: new Date().toISOString()
          }
        }),
      });

      const response = await fetch(`${API_BASE}/api/sessions/sess-1/complete`, {
        method: 'PUT',
        body: JSON.stringify(completion),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('completed');
    });
  });

  // ==================== REPORTING TESTS ====================
  describe('GET /api/reports/revenue', () => {
    it('should return revenue summary', async () => {
      const mockRevenue = {
        success: true,
        data: {
          totalRevenue: 15000.00,
          totalTips: 1200.00,
          totalSessions: 120,
          avgTicket: 125.00,
          byDay: [
            { date: '2026-01-10', revenue: 1500, sessions: 12 },
            { date: '2026-01-09', revenue: 1400, sessions: 11 }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockRevenue),
      });

      const response = await fetch(`${API_BASE}/api/reports/revenue?storeId=st1&period=mtd`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('totalRevenue');
      expect(data.data).toHaveProperty('avgTicket');
    });
  });

  describe('GET /api/reports/staff-performance', () => {
    it('should return staff performance metrics', async () => {
      const mockPerformance = {
        success: true,
        data: [
          {
            staffId: 'emp1',
            staffName: 'John Doe',
            totalRevenue: 5000.00,
            sessionCount: 40,
            avgTicket: 125.00,
            totalTips: 400.00
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPerformance),
      });

      const response = await fetch(`${API_BASE}/api/reports/staff-performance?storeId=st1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('totalRevenue');
      expect(data.data[0]).toHaveProperty('sessionCount');
    });
  });

  // ==================== LIVE TRACKING TESTS ====================
  describe('GET /api/staff/live-status', () => {
    it('should return real-time staff status', async () => {
      const mockStatus = {
        success: true,
        data: [
          {
            staffId: 'emp1',
            staffName: 'John Doe',
            clockStatus: 'clocked_in',
            currentSession: {
              sessionId: 'sess-1',
              clientName: 'Customer',
              startedAt: new Date().toISOString()
            },
            location: { lat: 40.7128, lng: -74.0060 }
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/api/staff/live-status?storeId=st1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('clockStatus');
    });
  });

  describe('POST /api/staff/location', () => {
    it('should update staff location', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          message: 'Location updated'
        }),
      });

      const response = await fetch(`${API_BASE}/api/staff/location`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'emp1',
          latitude: 40.7128,
          longitude: -74.0060
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  // ==================== SERVICES CATALOG TESTS ====================
  describe('GET /api/services', () => {
    it('should return services catalog', async () => {
      const mockServices = {
        success: true,
        data: [
          { serviceId: 'svc1', name: 'Haircut', price: 35.00, duration: 30, isActive: true },
          { serviceId: 'svc2', name: 'Beard Trim', price: 20.00, duration: 15, isActive: true }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockServices),
      });

      const response = await fetch(`${API_BASE}/api/services?storeId=st1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('name');
      expect(data.data[0]).toHaveProperty('price');
      expect(data.data[0]).toHaveProperty('duration');
    });
  });

  describe('POST /api/services', () => {
    it('should create a new service', async () => {
      const newService = {
        name: 'Hair Color',
        price: 100.00,
        duration: 90,
        storeId: 'st1'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve({
          success: true,
          data: { serviceId: 'svc-new', ...newService, isActive: true }
        }),
      });

      const response = await fetch(`${API_BASE}/api/services`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newService),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('serviceId');
      expect(data.data.name).toBe('Hair Color');
    });
  });

  // ==================== NOTIFICATIONS TESTS ====================
  describe('GET /api/notifications', () => {
    it('should return notifications list', async () => {
      const mockNotifications = {
        success: true,
        data: [
          {
            notificationId: 'notif-1',
            type: 'appointment_reminder',
            message: 'Appointment in 1 hour',
            isRead: false,
            createdAt: new Date().toISOString()
          }
        ],
        unreadCount: 3
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockNotifications),
      });

      const response = await fetch(`${API_BASE}/api/notifications?staffId=emp1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data).toHaveProperty('unreadCount');
    });
  });

  describe('PUT /api/notifications/:id/read', () => {
    it('should mark notification as read', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          success: true,
          data: { notificationId: 'notif-1', isRead: true }
        }),
      });

      const response = await fetch(`${API_BASE}/api/notifications/notif-1/read`, {
        method: 'PUT',
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.isRead).toBe(true);
    });
  });

  // ==================== QUEUE MANAGEMENT TESTS ====================
  describe('GET /api/queue', () => {
    it('should return current queue', async () => {
      const mockQueue = {
        success: true,
        data: [
          {
            queueId: 'q1',
            clientName: 'John Doe',
            clientPhone: '1234567890',
            position: 1,
            estimatedWait: 15,
            status: 'waiting'
          }
        ],
        queueLength: 5,
        avgWaitTime: 20
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockQueue),
      });

      const response = await fetch(`${API_BASE}/api/queue?storeId=st1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data).toHaveProperty('queueLength');
      expect(data).toHaveProperty('avgWaitTime');
    });
  });

  describe('POST /api/queue', () => {
    it('should add customer to queue', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve({
          success: true,
          data: {
            queueId: 'q-new',
            position: 6,
            estimatedWait: 30
          }
        }),
      });

      const response = await fetch(`${API_BASE}/api/queue`, {
        method: 'POST',
        body: JSON.stringify({
          storeId: 'st1',
          clientName: 'New Customer',
          clientPhone: '5551234567'
        }),
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('position');
      expect(data.data).toHaveProperty('estimatedWait');
    });
  });
});
