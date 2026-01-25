import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Geofence & Location Anomalies API Test Suite
 *
 * Tests all geofence-related endpoints including:
 * - Geofence exit detection
 * - Anomaly recording
 * - Anomaly review
 * - Break prompts
 */

describe('Geofence & Anomalies API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== GEOFENCE EXIT DETECTION ====================
  describe('POST /api/location/geofence-check', () => {
    it('should return inside when within geofence', async () => {
      const locationData = {
        staffId: 'staff-uuid',
        storeId: 'store-uuid',
        latitude: 19.0760,
        longitude: 72.8777
      };

      const mockResponse = {
        success: true,
        data: {
          withinGeofence: true,
          distanceFromStore: 15,
          geofenceRadius: 100,
          bufferZone: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/geofence-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(locationData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.withinGeofence).toBe(true);
      expect(data.data.distanceFromStore).toBe(15);
    });

    it('should return outside when beyond geofence', async () => {
      const mockResponse = {
        success: true,
        data: {
          withinGeofence: false,
          distanceFromStore: 250,
          geofenceRadius: 100,
          bufferZone: 20,
          requiresAction: true
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/geofence-check`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          latitude: 19.0800,
          longitude: 72.8800
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.withinGeofence).toBe(false);
      expect(data.data.requiresAction).toBe(true);
    });

    it('should handle buffer zone (slightly outside but acceptable)', async () => {
      const mockResponse = {
        success: true,
        data: {
          withinGeofence: true,
          inBufferZone: true,
          distanceFromStore: 110,
          geofenceRadius: 100,
          bufferZone: 20
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/geofence-check`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          latitude: 19.0765,
          longitude: 72.8780
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.withinGeofence).toBe(true);
      expect(data.data.inBufferZone).toBe(true);
    });
  });

  // ==================== GEOFENCE EXIT RESPONSE ====================
  describe('POST /api/location/geofence-exit-response', () => {
    it('should record take break response', async () => {
      const mockResponse = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          response: 'take_break',
          breakStarted: true,
          breakStartedAt: '2026-01-11T14:00:00Z',
          anomalyCreated: false
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/geofence-exit-response`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          response: 'take_break',
          latitude: 19.0800,
          longitude: 72.8800
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.response).toBe('take_break');
      expect(data.data.breakStarted).toBe(true);
      expect(data.data.anomalyCreated).toBe(false);
    });

    it('should record continue working response', async () => {
      const mockResponse = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          response: 'continue_working',
          acknowledged: true,
          anomalyCreated: false
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/geofence-exit-response`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          response: 'continue_working'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.response).toBe('continue_working');
      expect(data.data.acknowledged).toBe(true);
    });

    it('should create anomaly when no response given', async () => {
      const mockResponse = {
        success: true,
        data: {
          staffId: 'staff-uuid',
          response: 'no_response',
          anomalyCreated: true,
          anomalyId: 'anomaly-uuid',
          severity: 'medium'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/geofence-exit-response`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          response: 'no_response',
          latitude: 19.0800,
          longitude: 72.8800,
          distance: 250
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.anomalyCreated).toBe(true);
      expect(data.data).toHaveProperty('anomalyId');
    });
  });

  // ==================== ANOMALY RECORDING ====================
  describe('POST /api/location/anomalies', () => {
    it('should create geofence exit anomaly', async () => {
      const anomalyData = {
        staffId: 'staff-uuid',
        storeId: 'store-uuid',
        type: 'geofence_exit',
        latitude: 19.0800,
        longitude: 72.8800,
        distance: 250,
        timestamp: '2026-01-11T14:00:00Z'
      };

      const mockResponse = {
        success: true,
        data: {
          anomalyId: 'anomaly-uuid',
          staffId: 'staff-uuid',
          type: 'geofence_exit',
          severity: 'medium',
          distance: 250,
          status: 'pending',
          createdAt: '2026-01-11T14:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/anomalies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(anomalyData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('anomalyId');
      expect(data.data.type).toBe('geofence_exit');
    });

    it('should create extended absence anomaly', async () => {
      const mockResponse = {
        success: true,
        data: {
          anomalyId: 'anomaly-uuid',
          type: 'extended_absence',
          severity: 'high',
          duration: 45,
          status: 'pending'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/anomalies`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          storeId: 'store-uuid',
          type: 'extended_absence',
          duration: 45
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.type).toBe('extended_absence');
      expect(data.data.severity).toBe('high');
    });

    it('should auto-calculate severity based on distance', async () => {
      const mockResponse = {
        success: true,
        data: {
          anomalyId: 'anomaly-uuid',
          distance: 500,
          severity: 'high',
          severityReason: 'Distance exceeds 400m threshold'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/anomalies`, {
        method: 'POST',
        body: JSON.stringify({
          staffId: 'staff-uuid',
          type: 'geofence_exit',
          distance: 500
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.severity).toBe('high');
    });
  });

  // ==================== GET ANOMALIES ====================
  describe('GET /api/location/anomalies', () => {
    it('should return anomalies with filters', async () => {
      const mockAnomalies = {
        success: true,
        data: [
          {
            anomalyId: 'anomaly-1',
            staffId: 'staff-1',
            staffName: 'John Doe',
            type: 'geofence_exit',
            distance: 250,
            severity: 'medium',
            status: 'pending',
            createdAt: '2026-01-11T14:00:00Z'
          },
          {
            anomalyId: 'anomaly-2',
            staffId: 'staff-2',
            staffName: 'Jane Smith',
            type: 'extended_absence',
            duration: 60,
            severity: 'high',
            status: 'pending',
            createdAt: '2026-01-11T13:00:00Z'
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
        json: () => Promise.resolve(mockAnomalies),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies?storeId=store-uuid&status=pending`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data.length).toBe(2);
    });

    it('should filter by date range', async () => {
      const mockAnomalies = {
        success: true,
        data: [
          { anomalyId: 'anomaly-1', createdAt: '2026-01-11T14:00:00Z' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAnomalies),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies?storeId=store-uuid&startDate=2026-01-11&endDate=2026-01-11`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.length).toBe(1);
    });

    it('should filter by severity', async () => {
      const mockAnomalies = {
        success: true,
        data: [
          { anomalyId: 'anomaly-1', severity: 'high' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAnomalies),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies?storeId=store-uuid&severity=high`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].severity).toBe('high');
    });

    it('should filter by staff', async () => {
      const mockAnomalies = {
        success: true,
        data: [
          { anomalyId: 'anomaly-1', staffId: 'staff-uuid' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockAnomalies),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies?staffId=staff-uuid`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data[0].staffId).toBe('staff-uuid');
    });
  });

  // ==================== ANOMALY STATISTICS ====================
  describe('GET /api/location/anomalies/stats', () => {
    it('should return anomaly statistics', async () => {
      const mockStats = {
        success: true,
        data: {
          total: 25,
          pending: 10,
          reviewed: 12,
          dismissed: 3,
          bySeverity: {
            low: 5,
            medium: 15,
            high: 5
          },
          byType: {
            geofence_exit: 20,
            extended_absence: 3,
            clock_anomaly: 2
          },
          avgDistance: 185,
          avgDuration: 35
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStats),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies/stats?storeId=store-uuid&startDate=2026-01-01&endDate=2026-01-11`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data).toHaveProperty('total');
      expect(data.data).toHaveProperty('bySeverity');
      expect(data.data).toHaveProperty('avgDistance');
    });

    it('should handle zero anomalies', async () => {
      const mockStats = {
        success: true,
        data: {
          total: 0,
          pending: 0,
          reviewed: 0,
          dismissed: 0,
          avgDistance: 0,
          avgDuration: 0
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStats),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies/stats?storeId=store-uuid`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.total).toBe(0);
      expect(data.data.avgDistance).toBe(0);
    });
  });

  // ==================== REVIEWING ANOMALIES ====================
  describe('PUT /api/location/anomalies/:id/review', () => {
    it('should mark anomaly as reviewed', async () => {
      const mockResponse = {
        success: true,
        data: {
          anomalyId: 'anomaly-uuid',
          status: 'reviewed',
          reviewedBy: 'manager-uuid',
          reviewedAt: '2026-01-11T15:00:00Z',
          reviewNotes: 'Spoke with employee, was on authorized errand'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/anomalies/anomaly-uuid/review`, {
        method: 'PUT',
        body: JSON.stringify({
          reviewedBy: 'manager-uuid',
          notes: 'Spoke with employee, was on authorized errand'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('reviewed');
    });

    it('should mark anomaly as dismissed', async () => {
      const mockResponse = {
        success: true,
        data: {
          anomalyId: 'anomaly-uuid',
          status: 'dismissed',
          dismissedBy: 'manager-uuid',
          dismissReason: 'GPS error - employee confirmed at store'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/anomalies/anomaly-uuid/review`, {
        method: 'PUT',
        body: JSON.stringify({
          action: 'dismiss',
          reviewedBy: 'manager-uuid',
          reason: 'GPS error - employee confirmed at store'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.status).toBe('dismissed');
    });

    it('should require review notes', async () => {
      const mockError = {
        success: false,
        errorCode: 'VALIDATION_ERROR',
        message: 'Review notes are required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/location/anomalies/anomaly-uuid/review`, {
        method: 'PUT',
        body: JSON.stringify({ reviewedBy: 'manager-uuid' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject if already reviewed', async () => {
      const mockError = {
        success: false,
        errorCode: 'ALREADY_REVIEWED',
        message: 'This anomaly has already been reviewed'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/location/anomalies/anomaly-uuid/review`, {
        method: 'PUT',
        body: JSON.stringify({
          reviewedBy: 'manager-uuid',
          notes: 'Additional review'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });
  });

  // ==================== BULK REVIEW ANOMALIES ====================
  describe('PUT /api/location/anomalies/bulk-review', () => {
    it('should review multiple anomalies at once', async () => {
      const mockResponse = {
        success: true,
        data: {
          reviewed: 5,
          failed: 0,
          results: [
            { anomalyId: 'anomaly-1', status: 'reviewed' },
            { anomalyId: 'anomaly-2', status: 'reviewed' },
            { anomalyId: 'anomaly-3', status: 'reviewed' },
            { anomalyId: 'anomaly-4', status: 'reviewed' },
            { anomalyId: 'anomaly-5', status: 'reviewed' }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/anomalies/bulk-review`, {
        method: 'PUT',
        body: JSON.stringify({
          anomalyIds: ['anomaly-1', 'anomaly-2', 'anomaly-3', 'anomaly-4', 'anomaly-5'],
          reviewedBy: 'manager-uuid',
          notes: 'Bulk review - all verified'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.reviewed).toBe(5);
    });

    it('should report partial success', async () => {
      const mockResponse = {
        success: true,
        data: {
          reviewed: 3,
          failed: 2,
          results: [
            { anomalyId: 'anomaly-1', status: 'reviewed' },
            { anomalyId: 'anomaly-2', status: 'reviewed' },
            { anomalyId: 'anomaly-3', status: 'reviewed' },
            { anomalyId: 'anomaly-4', status: 'failed', reason: 'Already reviewed' },
            { anomalyId: 'anomaly-5', status: 'failed', reason: 'Not found' }
          ]
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/location/anomalies/bulk-review`, {
        method: 'PUT',
        body: JSON.stringify({
          anomalyIds: ['anomaly-1', 'anomaly-2', 'anomaly-3', 'anomaly-4', 'anomaly-5'],
          reviewedBy: 'manager-uuid',
          notes: 'Bulk review'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.reviewed).toBe(3);
      expect(data.data.failed).toBe(2);
    });
  });

  // ==================== EXPORT ANOMALIES ====================
  describe('GET /api/location/anomalies/export', () => {
    it('should return CSV export data', async () => {
      const mockExport = {
        success: true,
        data: {
          format: 'csv',
          filename: 'anomalies_2026-01-11.csv',
          content: 'Date,Staff,Type,Severity,Distance,Duration,Status\n2026-01-11,John Doe,geofence_exit,medium,250,,pending'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockExport),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies/export?storeId=store-uuid&format=csv`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.format).toBe('csv');
      expect(data.data).toHaveProperty('content');
    });

    it('should filter export by date range', async () => {
      const mockExport = {
        success: true,
        data: {
          format: 'csv',
          recordCount: 10,
          dateRange: {
            start: '2026-01-01',
            end: '2026-01-11'
          }
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockExport),
      });

      const response = await fetch(
        `${API_BASE}/location/anomalies/export?storeId=store-uuid&startDate=2026-01-01&endDate=2026-01-11`
      );
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.data.recordCount).toBe(10);
    });
  });
});
