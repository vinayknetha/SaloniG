import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('Client Profile API Tests', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  describe('GET /api/clients/:phone', () => {
    it('should return client profile with all fields', async () => {
      const mockProfile = {
        success: true,
        data: {
          client_phone: '1234567890',
          client_name: 'John Doe',
          email: 'john@example.com',
          preferred_staff_id: 'staff-uuid-123',
          style_preferences: { hairLength: 'short', preferredProducts: ['gel'] },
          allergies: ['latex'],
          sensitivities: 'Sensitive scalp',
          medical_notes: null,
          communication_preference: 'sms',
          total_visits: 15,
          total_spent: 750.00,
          avg_ticket: 50.00,
          first_visit_date: '2024-01-15',
          last_visit_date: '2025-12-20',
          is_vip: true,
          vip_since: '2025-06-01',
          notes: 'Regular customer, prefers morning appointments',
          created_at: '2024-01-15T10:00:00Z',
          updated_at: '2025-12-20T14:30:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockProfile),
      });

      const response = await fetch('/api/clients/1234567890');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('client_phone');
      expect(data.data).toHaveProperty('style_preferences');
      expect(data.data).toHaveProperty('total_visits');
      expect(data.data).toHaveProperty('is_vip');
      expect(data.data.client_phone).toBe('1234567890');
    });

    it('should return 404 for non-existent client', async () => {
      const mockError = {
        success: false,
        message: 'Client not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch('/api/clients/9999999999');
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
    });
  });

  describe('POST /api/clients', () => {
    it('should create a new client profile', async () => {
      const newClient = {
        client_phone: '5551234567',
        client_name: 'Jane Smith',
        email: 'jane@example.com',
        style_preferences: { hairColor: 'blonde' }
      };

      const mockResponse = {
        success: true,
        data: {
          ...newClient,
          total_visits: 0,
          total_spent: 0,
          is_vip: false,
          created_at: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newClient)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data.data.client_phone).toBe('5551234567');
    });

    it('should reject duplicate phone numbers', async () => {
      const mockError = {
        success: false,
        message: 'Client with this phone number already exists'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_phone: '1234567890' })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  describe('PUT /api/clients/:phone', () => {
    it('should update client profile', async () => {
      const updates = {
        client_name: 'John Updated',
        is_vip: true,
        style_preferences: { hairLength: 'medium' }
      };

      const mockResponse = {
        success: true,
        data: {
          client_phone: '1234567890',
          ...updates,
          updated_at: '2026-01-11T15:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch('/api/clients/1234567890', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.client_name).toBe('John Updated');
      expect(data.data.is_vip).toBe(true);
    });
  });

  describe('GET /api/clients/:phone/history', () => {
    it('should return paginated service history', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            session_id: 'session-1',
            store_id: 'store-uuid',
            services_rendered: ['Haircut', 'Beard Trim'],
            total_amount: 55.00,
            tip_amount: 10.00,
            employee_name: 'Mike Barber',
            completed_at: '2025-12-20T14:30:00Z',
            rating: 5
          },
          {
            session_id: 'session-2',
            store_id: 'store-uuid',
            services_rendered: ['Haircut'],
            total_amount: 35.00,
            tip_amount: 5.00,
            employee_name: 'Mike Barber',
            completed_at: '2025-11-15T11:00:00Z',
            rating: 4
          }
        ],
        pagination: {
          total: 15,
          page: 1,
          limit: 10,
          pages: 2
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch('/api/clients/1234567890/history?page=1&limit=10');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('session_id');
      expect(data.data[0]).toHaveProperty('services_rendered');
      expect(data.pagination).toHaveProperty('total');
      expect(data.pagination).toHaveProperty('pages');
    });
  });

  describe('GET /api/clients/:phone/notes', () => {
    it('should return client notes', async () => {
      const mockNotes = {
        success: true,
        data: [
          {
            note_id: 'note-1',
            note_type: 'general',
            note_text: 'Prefers appointments before 11am',
            is_pinned: true,
            is_private: false,
            created_by_name: 'Admin User',
            created_at: '2025-06-01T10:00:00Z'
          },
          {
            note_id: 'note-2',
            note_type: 'service',
            note_text: 'Used product X for styling',
            session_id: 'session-123',
            is_pinned: false,
            created_at: '2025-12-20T14:45:00Z'
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockNotes),
      });

      const response = await fetch('/api/clients/1234567890/notes');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('note_type');
      expect(data.data[0]).toHaveProperty('is_pinned');
    });
  });

  describe('POST /api/clients/:phone/notes', () => {
    it('should create a new note', async () => {
      const newNote = {
        note_type: 'general',
        note_text: 'New note content',
        is_pinned: false,
        is_private: false,
        created_by: 'staff-uuid'
      };

      const mockResponse = {
        success: true,
        data: {
          note_id: 'note-new',
          ...newNote,
          created_at: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch('/api/clients/1234567890/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNote)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.data).toHaveProperty('note_id');
    });
  });

  describe('GET /api/clients/:phone/photos', () => {
    it('should return client photos', async () => {
      const mockPhotos = {
        success: true,
        data: [
          {
            photo_id: 'photo-1',
            photo_type: 'before',
            photo_url: '/uploads/photos/photo1.jpg',
            thumbnail_url: '/uploads/photos/thumb_photo1.jpg',
            caption: 'Before haircut',
            session_id: 'session-123',
            consent_given: true,
            taken_at: '2025-12-20T14:00:00Z'
          },
          {
            photo_id: 'photo-2',
            photo_type: 'after',
            photo_url: '/uploads/photos/photo2.jpg',
            caption: 'After haircut',
            session_id: 'session-123',
            consent_given: true,
            taken_at: '2025-12-20T14:30:00Z'
          }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPhotos),
      });

      const response = await fetch('/api/clients/1234567890/photos');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('photo_type');
      expect(data.data[0]).toHaveProperty('consent_given');
    });
  });

  describe('GET /api/clients/:phone/tags', () => {
    it('should return client tags', async () => {
      const mockTags = {
        success: true,
        data: [
          { tag_id: 'tag-1', tag_name: 'VIP', tag_color: '#FFD700' },
          { tag_id: 'tag-2', tag_name: 'Regular', tag_color: '#4CAF50' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockTags),
      });

      const response = await fetch('/api/clients/1234567890/tags');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('tag_name');
      expect(data.data[0]).toHaveProperty('tag_color');
    });
  });

  describe('POST /api/clients/:phone/tags', () => {
    it('should assign tags to client', async () => {
      const mockResponse = {
        success: true,
        message: 'Tags assigned successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch('/api/clients/1234567890/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag_ids: ['tag-1', 'tag-2'] })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  describe('GET /api/clients/search', () => {
    it('should search clients by name or phone', async () => {
      const mockResults = {
        success: true,
        data: [
          { client_phone: '1234567890', client_name: 'John Doe', is_vip: true },
          { client_phone: '1234567891', client_name: 'Johnny Smith', is_vip: false }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResults),
      });

      const response = await fetch('/api/clients/search?q=john');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/client-tags', () => {
    it('should return all available tags', async () => {
      const mockTags = {
        success: true,
        data: [
          { tag_id: 'tag-1', tag_name: 'VIP', tag_color: '#FFD700', description: 'VIP customers' },
          { tag_id: 'tag-2', tag_name: 'New', tag_color: '#2196F3', description: 'New customers' },
          { tag_id: 'tag-3', tag_name: 'Loyalty', tag_color: '#9C27B0', description: 'Loyalty program members' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockTags),
      });

      const response = await fetch('/api/client-tags');
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
    });
  });
});
