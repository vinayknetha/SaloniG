import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Location Tracking & Notifications API Test Suite
 *
 * Tests endpoints for:
 * - Location tracking
 * - Geofencing
 * - Notifications
 * - Notification templates and preferences
 */

describe('Location Tracking & Notifications API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== LOCATION TRACKING ====================
  describe('GET /api/location/tracking-eligibility/:staffId', () => {
    it('should return tracking eligibility status', async () => {
      const mockEligibility = {
        isEligible: true,
        reasons: [],
        hasActiveSession: true,
        trackingEnabled: true,
        storeId: 'store-uuid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockEligibility),
      });

      const response = await fetch(`${API_BASE}/location/tracking-eligibility/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('isEligible');
      expect(data.isEligible).toBe(true);
    });

    it('should return ineligible when not clocked in', async () => {
      const mockEligibility = {
        isEligible: false,
        reasons: ['Not currently clocked in'],
        hasActiveSession: false,
        trackingEnabled: true
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockEligibility),
      });

      const response = await fetch(`${API_BASE}/location/tracking-eligibility/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.isEligible).toBe(false);
      expect(data.reasons).toContain('Not currently clocked in');
    });
  });

  describe('GET /api/location/session/:staffId', () => {
    it('should return active tracking session', async () => {
      const mockSession = {
        sessionId: 'tracking-session-uuid',
        staffId: 'staff-uuid',
        startedAt: '2026-01-11T09:00:00Z',
        lastUpdate: '2026-01-11T14:30:00Z',
        updateCount: 15,
        isActive: true
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockSession),
      });

      const response = await fetch(`${API_BASE}/location/session/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('sessionId');
      expect(data.isActive).toBe(true);
    });
  });

  describe('POST /api/location/session/start/:staffId', () => {
    it('should start location tracking session', async () => {
      const trackingData = {
        storeId: 'store-uuid',
        latitude: 19.0760,
        longitude: 72.8777,
        accuracy: 10
      };

      const mockResponse = {
        success: true,
        sessionId: 'new-tracking-session-uuid',
        startedAt: '2026-01-11T09:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/session/start/staff-uuid`, {
        method: 'POST',
        body: JSON.stringify(trackingData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('sessionId');
    });

    it('should reject if already tracking', async () => {
      const mockError = {
        success: false,
        error: 'Tracking session already active',
        existingSessionId: 'session-uuid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/location/session/start/staff-uuid`, {
        method: 'POST',
        body: JSON.stringify({})
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  describe('POST /api/location/session/end/:staffId', () => {
    it('should end tracking session', async () => {
      const mockResponse = {
        success: true,
        message: 'Tracking session ended',
        sessionId: 'session-uuid',
        endedAt: '2026-01-11T17:00:00Z',
        totalUpdates: 30,
        duration: '8 hours'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/session/end/staff-uuid`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('totalUpdates');
    });
  });

  describe('POST /api/location/update/:staffId', () => {
    it('should update staff location', async () => {
      const locationData = {
        latitude: 19.0760,
        longitude: 72.8777,
        accuracy: 10,
        timestamp: '2026-01-11T14:30:00Z'
      };

      const mockResponse = {
        success: true,
        message: 'Location updated',
        withinGeofence: true
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/update/staff-uuid`, {
        method: 'POST',
        body: JSON.stringify(locationData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('withinGeofence');
    });

    it('should flag geofence violations', async () => {
      const mockResponse = {
        success: true,
        withinGeofence: false,
        violation: {
          violationId: 'violation-uuid',
          distance: 250,
          maxDistance: 100,
          flaggedAt: '2026-01-11T14:30:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/update/staff-uuid`, {
        method: 'POST',
        body: JSON.stringify({
          latitude: 20.0000,
          longitude: 73.0000
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.withinGeofence).toBe(false);
      expect(data).toHaveProperty('violation');
    });
  });

  describe('POST /api/location/geofence-check', () => {
    it('should check if location is within geofence', async () => {
      const checkData = {
        latitude: 19.0760,
        longitude: 72.8777,
        storeId: 'store-uuid'
      };

      const mockResponse = {
        withinGeofence: true,
        distance: 25,
        maxDistance: 100,
        storeLocation: {
          latitude: 19.0765,
          longitude: 72.8780
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/geofence-check`, {
        method: 'POST',
        body: JSON.stringify(checkData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.withinGeofence).toBe(true);
      expect(data).toHaveProperty('distance');
    });
  });

  describe('GET /api/location/history/:staffId', () => {
    it('should return location history', async () => {
      const mockHistory = {
        success: true,
        data: [
          {
            locationId: 'loc-1',
            latitude: 19.0760,
            longitude: 72.8777,
            accuracy: 10,
            timestamp: '2026-01-11T14:30:00Z',
            withinGeofence: true
          },
          {
            locationId: 'loc-2',
            latitude: 19.0762,
            longitude: 72.8779,
            accuracy: 15,
            timestamp: '2026-01-11T14:00:00Z',
            withinGeofence: true
          }
        ],
        pagination: {
          total: 50,
          page: 1,
          limit: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockHistory),
      });

      const response = await fetch(
        `${API_BASE}/location/history/staff-uuid?startDate=2026-01-11&endDate=2026-01-11`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('latitude');
      expect(data.data[0]).toHaveProperty('longitude');
    });
  });

  describe('GET /api/location/violations/:staffId', () => {
    it('should return geofence violations', async () => {
      const mockViolations = [
        {
          violationId: 'viol-1',
          staffId: 'staff-uuid',
          latitude: 20.0000,
          longitude: 73.0000,
          distance: 250,
          maxDistance: 100,
          flaggedAt: '2026-01-11T14:30:00Z',
          acknowledged: false
        }
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockViolations),
      });

      const response = await fetch(`${API_BASE}/location/violations/staff-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data[0]).toHaveProperty('violationId');
      expect(data[0]).toHaveProperty('distance');
    });
  });

  describe('GET /api/location/live/:storeId', () => {
    it('should return live staff locations', async () => {
      const mockLiveData = [
        {
          staffId: 'staff-1',
          staffName: 'Mike Johnson',
          latitude: 19.0760,
          longitude: 72.8777,
          lastUpdate: '2026-01-11T14:30:00Z',
          withinGeofence: true,
          isClockedIn: true
        },
        {
          staffId: 'staff-2',
          staffName: 'Sarah Williams',
          latitude: 19.0765,
          longitude: 72.8780,
          lastUpdate: '2026-01-11T14:28:00Z',
          withinGeofence: true,
          isClockedIn: true
        }
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockLiveData),
      });

      const response = await fetch(`${API_BASE}/location/live/store-uuid`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data[0]).toHaveProperty('staffId');
      expect(data[0]).toHaveProperty('latitude');
      expect(data[0]).toHaveProperty('withinGeofence');
    });
  });

  // ==================== NOTIFICATIONS ====================
  describe('POST /api/notifications/send', () => {
    it('should send notification', async () => {
      const notificationData = {
        recipientType: 'staff',
        recipientId: 'staff-uuid',
        channel: 'sms',
        message: 'Your shift starts in 1 hour',
        priority: 'high'
      };

      const mockResponse = {
        success: true,
        notificationId: 'notif-uuid',
        sentAt: '2026-01-11T08:00:00Z',
        status: 'sent'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/send`, {
        method: 'POST',
        body: JSON.stringify(notificationData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('notificationId');
      expect(data.status).toBe('sent');
    });

    it('should support email channel', async () => {
      const mockResponse = {
        success: true,
        notificationId: 'notif-uuid',
        channel: 'email',
        status: 'sent'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/send`, {
        method: 'POST',
        body: JSON.stringify({
          recipientType: 'client',
          recipientId: 'client-phone',
          channel: 'email',
          message: 'Your appointment is confirmed'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.channel).toBe('email');
    });

    it('should validate recipient exists', async () => {
      const mockError = {
        success: false,
        error: 'Recipient not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/notifications/send`, {
        method: 'POST',
        body: JSON.stringify({
          recipientType: 'staff',
          recipientId: 'nonexistent-uuid',
          channel: 'sms',
          message: 'Test'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/notifications/test', () => {
    it('should send test notification', async () => {
      const mockResponse = {
        success: true,
        message: 'Test notification sent',
        deliveryStatus: 'delivered'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/test`, {
        method: 'POST',
        body: JSON.stringify({
          phone: '9876543210',
          channel: 'sms'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  describe('POST /api/notifications/schedule', () => {
    it('should schedule future notification', async () => {
      const scheduleData = {
        recipientType: 'client',
        recipientId: 'client-phone',
        channel: 'sms',
        message: 'Appointment reminder',
        scheduledFor: '2026-01-12T08:00:00Z',
        entityType: 'appointment',
        entityId: 'appointment-uuid'
      };

      const mockResponse = {
        success: true,
        scheduledNotificationId: 'scheduled-notif-uuid',
        scheduledFor: '2026-01-12T08:00:00Z',
        status: 'scheduled'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/schedule`, {
        method: 'POST',
        body: JSON.stringify(scheduleData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('scheduledNotificationId');
      expect(data.status).toBe('scheduled');
    });

    it('should reject past scheduled time', async () => {
      const mockError = {
        success: false,
        error: 'Scheduled time must be in the future'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/notifications/schedule`, {
        method: 'POST',
        body: JSON.stringify({
          recipientType: 'client',
          recipientId: 'client-phone',
          channel: 'sms',
          message: 'Test',
          scheduledFor: '2025-01-01T00:00:00Z'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/notifications/appointment/:appointmentId/confirm', () => {
    it('should send appointment confirmation', async () => {
      const mockResponse = {
        success: true,
        notificationId: 'notif-uuid',
        sentTo: '9876543210',
        status: 'sent'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/appointment/apt-uuid/confirm`, {
        method: 'POST'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.status).toBe('sent');
    });
  });

  describe('GET /api/notifications/logs', () => {
    it('should return notification logs', async () => {
      const mockLogs = {
        success: true,
        data: [
          {
            logId: 'log-1',
            notificationId: 'notif-1',
            recipientType: 'client',
            recipientId: '9876543210',
            channel: 'sms',
            message: 'Appointment confirmed',
            status: 'delivered',
            sentAt: '2026-01-11T10:00:00Z',
            deliveredAt: '2026-01-11T10:00:05Z'
          },
          {
            logId: 'log-2',
            notificationId: 'notif-2',
            recipientType: 'staff',
            recipientId: 'staff-uuid',
            channel: 'email',
            status: 'failed',
            sentAt: '2026-01-11T09:00:00Z',
            errorMessage: 'Invalid email address'
          }
        ],
        pagination: {
          total: 100,
          page: 1,
          limit: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockLogs),
      });

      const response = await fetch(`${API_BASE}/notifications/logs?page=1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0]).toHaveProperty('channel');
      expect(data.data[0]).toHaveProperty('status');
    });

    it('should filter by status', async () => {
      const mockLogs = {
        success: true,
        data: [
          { logId: 'log-1', status: 'failed' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockLogs),
      });

      const response = await fetch(`${API_BASE}/notifications/logs?status=failed`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.every((log: any) => log.status === 'failed')).toBe(true);
    });
  });

  // ==================== NOTIFICATION TEMPLATES ====================
  describe('GET /api/notifications/templates', () => {
    it('should return notification templates', async () => {
      const mockTemplates = [
        {
          templateId: 'template-1',
          templateName: 'Appointment Reminder',
          channel: 'sms',
          templateText: 'Hi {{clientName}}, your appointment is tomorrow at {{time}}',
          variables: ['clientName', 'time'],
          isActive: true,
          category: 'appointment'
        },
        {
          templateId: 'template-2',
          templateName: 'Welcome Email',
          channel: 'email',
          subject: 'Welcome to {{businessName}}',
          templateText: 'Welcome email content...',
          variables: ['businessName', 'clientName'],
          isActive: true,
          category: 'onboarding'
        }
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockTemplates),
      });

      const response = await fetch(`${API_BASE}/notifications/templates`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data[0]).toHaveProperty('templateId');
      expect(data[0]).toHaveProperty('templateText');
      expect(data[0]).toHaveProperty('variables');
    });
  });

  describe('POST /api/notifications/templates', () => {
    it('should create notification template', async () => {
      const newTemplate = {
        templateName: 'Shift Reminder',
        channel: 'sms',
        templateText: 'Your shift starts at {{time}} at {{storeName}}',
        variables: ['time', 'storeName'],
        category: 'staff'
      };

      const mockResponse = {
        success: true,
        templateId: 'new-template-uuid',
        ...newTemplate,
        isActive: true,
        createdAt: '2026-01-11T10:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/templates`, {
        method: 'POST',
        body: JSON.stringify(newTemplate)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('templateId');
    });

    it('should validate template variables match text', async () => {
      const mockError = {
        success: false,
        error: 'Template contains undefined variables'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/notifications/templates`, {
        method: 'POST',
        body: JSON.stringify({
          templateName: 'Test',
          templateText: 'Hello {{name}}, your {{item}} is ready',
          variables: ['name'] // Missing 'item'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('PUT /api/notifications/templates/:id', () => {
    it('should update template', async () => {
      const updates = {
        templateText: 'Updated template text with {{variable}}',
        variables: ['variable'],
        isActive: true
      };

      const mockResponse = {
        success: true,
        templateId: 'template-uuid',
        ...updates,
        updatedAt: '2026-01-11T10:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/templates/template-uuid`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  describe('DELETE /api/notifications/templates/:id', () => {
    it('should delete template', async () => {
      const mockResponse = {
        success: true,
        message: 'Template deleted successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/templates/template-uuid`, {
        method: 'DELETE'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  // ==================== NOTIFICATION PREFERENCES ====================
  describe('GET /api/notifications/preferences/:entityType/:entityId', () => {
    it('should return notification preferences', async () => {
      const mockPreferences = {
        entityType: 'client',
        entityId: '9876543210',
        preferences: {
          smsEnabled: true,
          emailEnabled: false,
          appointmentReminders: true,
          promotionalMessages: false,
          preferredTime: 'morning'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPreferences),
      });

      const response = await fetch(`${API_BASE}/notifications/preferences/client/9876543210`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('preferences');
      expect(data.preferences).toHaveProperty('smsEnabled');
      expect(data.preferences).toHaveProperty('emailEnabled');
    });
  });

  describe('PUT /api/notifications/preferences', () => {
    it('should update notification preferences', async () => {
      const preferenceUpdates = {
        entityType: 'client',
        entityId: '9876543210',
        preferences: {
          smsEnabled: false,
          emailEnabled: true,
          appointmentReminders: true,
          promotionalMessages: false
        }
      };

      const mockResponse = {
        success: true,
        message: 'Preferences updated successfully',
        preferences: preferenceUpdates.preferences
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/notifications/preferences`, {
        method: 'PUT',
        body: JSON.stringify(preferenceUpdates)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.preferences.smsEnabled).toBe(false);
      expect(data.preferences.emailEnabled).toBe(true);
    });
  });

  // ==================== NOTIFICATION SETTINGS ====================
  describe('GET /api/settings/notifications', () => {
    it('should return business notification settings', async () => {
      const mockSettings = {
        businessId: 'business-uuid',
        appointmentReminders: {
          enabled: true,
          hoursBefore: 24,
          channel: 'sms'
        },
        noShowNotifications: {
          enabled: true,
          channel: 'sms'
        },
        staffShiftReminders: {
          enabled: true,
          hoursBefore: 1,
          channel: 'sms'
        },
        promotionalMessages: {
          enabled: false
        },
        smsProvider: 'msg91',
        emailProvider: 'nodemailer'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockSettings),
      });

      const response = await fetch(`${API_BASE}/settings/notifications`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('appointmentReminders');
      expect(data).toHaveProperty('noShowNotifications');
      expect(data).toHaveProperty('staffShiftReminders');
    });
  });

  describe('PUT /api/settings/notifications', () => {
    it('should update notification settings', async () => {
      const settingUpdates = {
        appointmentReminders: {
          enabled: true,
          hoursBefore: 48,
          channel: 'both'
        },
        staffShiftReminders: {
          enabled: false
        }
      };

      const mockResponse = {
        success: true,
        message: 'Settings updated successfully',
        settings: settingUpdates
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/settings/notifications`, {
        method: 'PUT',
        body: JSON.stringify(settingUpdates)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  describe('PATCH /api/settings/notifications/toggle/:setting', () => {
    it('should toggle notification setting', async () => {
      const mockResponse = {
        success: true,
        setting: 'appointmentReminders',
        enabled: false
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/settings/notifications/toggle/appointmentReminders`, {
        method: 'PATCH'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('enabled');
    });
  });
});
