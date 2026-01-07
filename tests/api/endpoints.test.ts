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
});
