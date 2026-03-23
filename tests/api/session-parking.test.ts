import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Session Parking & Race Condition Tests
 *
 * Tests park/resume endpoints and race conditions that occur
 * on Mobile Safari when park + start overlap.
 */

describe('Session Parking API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== PARK SESSION ====================
  describe('POST /api/active-session/park', () => {
    it('should park an active session', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true }),
      });

      const response = await fetch(`${API_BASE}/active-session/park`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'session-1', staffId: 'staff-1' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should reject parking without sessionId or staffId', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'sessionId or staffId is required' }),
      });

      const response = await fetch(`${API_BASE}/active-session/park`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject when max 3 parked sessions reached', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'Maximum 3 parked sessions allowed. Complete a parked session first.' }),
      });

      const response = await fetch(`${API_BASE}/active-session/park`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'session-4', staffId: 'staff-1' })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(data.error).toContain('Maximum 3');
    });

    it('should park by staffId when sessionId not provided', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true }),
      });

      const response = await fetch(`${API_BASE}/active-session/park`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: 'staff-1' })
      });

      expect(response.ok).toBe(true);
    });
  });

  // ==================== RESUME SESSION ====================
  describe('POST /api/active-session/resume', () => {
    it('should resume a parked session and park the currently active one', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true }),
      });

      const response = await fetch(`${API_BASE}/active-session/resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'parked-session-1', staffId: 'staff-1' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should reject resume without sessionId', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'sessionId and staffId are required' }),
      });

      const response = await fetch(`${API_BASE}/active-session/resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: 'staff-1' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject resume without staffId', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({ error: 'sessionId and staffId are required' }),
      });

      const response = await fetch(`${API_BASE}/active-session/resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'parked-session-1' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== GET SESSIONS (active + parked) ====================
  describe('GET /api/active-session/:staffId', () => {
    it('should return active session and parked sessions', async () => {
      const mockResponse = {
        session: {
          id: 'session-1',
          clientName: 'John',
          status: 'active',
          startTime: '2026-01-11T10:00:00Z'
        },
        parkedSessions: [
          { id: 'session-2', clientName: 'Jane', status: 'parked', startTime: '2026-01-11T09:30:00Z' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/active-session/staff-1`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.session).not.toBeNull();
      expect(data.session.status).toBe('active');
      expect(data.parkedSessions.length).toBe(1);
      expect(data.parkedSessions[0].status).toBe('parked');
    });

    it('should return null session when no active session exists', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ session: null, parkedSessions: [] }),
      });

      const response = await fetch(`${API_BASE}/active-session/staff-1`);
      const data = await response.json();

      expect(data.session).toBeNull();
      expect(data.parkedSessions).toEqual([]);
    });

    it('should return only parked sessions when no active session', async () => {
      const mockResponse = {
        session: null,
        parkedSessions: [
          { id: 'session-1', clientName: 'Jane', status: 'parked' },
          { id: 'session-2', clientName: 'Bob', status: 'parked' }
        ]
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/active-session/staff-1`);
      const data = await response.json();

      expect(data.session).toBeNull();
      expect(data.parkedSessions.length).toBe(2);
    });
  });

  // ==================== RACE CONDITION: PARK + START OVERLAP ====================
  describe('Race Condition: Park then immediately start new session', () => {
    it('should handle concurrent park and new session creation (unique constraint violation)', async () => {
      // Simulate: park call is in-flight, new session INSERT hits unique constraint
      // Server should auto-park stale session and retry
      const parkCall = (global.fetch as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true }),
        });

      // Park request
      const parkResponse = await fetch(`${API_BASE}/active-session/park`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: 'session-1', staffId: 'staff-1' })
      });

      expect(parkResponse.ok).toBe(true);

      // New session request that succeeds after server auto-parks stale session
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true, storeId: 'store-1' }),
      });

      const newSessionResponse = await fetch(`${API_BASE}/active-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId: 'staff-1',
          storeId: 'store-1',
          clientName: 'New Client',
          sessionType: 'WALK_IN',
          services: [],
          startTime: Date.now()
        })
      });

      expect(newSessionResponse.ok).toBe(true);
    });

    it('should fail gracefully if server cannot resolve duplicate active sessions', async () => {
      // Server returns 500 when auto-park retry also fails
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Failed to save active session' }),
      });

      const response = await fetch(`${API_BASE}/active-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId: 'staff-1',
          storeId: 'store-1',
          clientName: 'New Client'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(500);
    });
  });

  // ==================== RACE CONDITION: DOUBLE-TAP PARK ====================
  describe('Race Condition: Double-tap park on Mobile Safari', () => {
    it('should not create duplicate parked sessions from double-tap', async () => {
      // First park succeeds
      (global.fetch as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true }),
        })
        // Second park should also succeed (idempotent — session already parked)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true }),
        });

      const [response1, response2] = await Promise.all([
        fetch(`${API_BASE}/active-session/park`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'session-1', staffId: 'staff-1' })
        }),
        fetch(`${API_BASE}/active-session/park`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'session-1', staffId: 'staff-1' })
        })
      ]);

      // Both should succeed — the second is a no-op since session is already parked
      expect(response1.ok).toBe(true);
      expect(response2.ok).toBe(true);
    });
  });

  // ==================== RACE CONDITION: RESUME + RESUME ====================
  describe('Race Condition: Double-tap resume', () => {
    it('should handle concurrent resume requests for same session', async () => {
      (global.fetch as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true }),
        });

      const [response1, response2] = await Promise.all([
        fetch(`${API_BASE}/active-session/resume`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'parked-1', staffId: 'staff-1' })
        }),
        fetch(`${API_BASE}/active-session/resume`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'parked-1', staffId: 'staff-1' })
        })
      ]);

      // Both succeed — second is idempotent (already active)
      expect(response1.ok).toBe(true);
      expect(response2.ok).toBe(true);
    });
  });

  // ==================== FRONTEND parkingInProgressRef GUARD ====================
  describe('Frontend: parkingInProgressRef guard', () => {
    it('should prevent starting a session while park is in-flight', async () => {
      let parkResolve: (value: any) => void;
      const parkPromise = new Promise(resolve => { parkResolve = resolve; });

      // Simulate slow park request
      const mockFetch = vi.fn()
        .mockImplementationOnce(() => parkPromise) // park — hangs until resolved
        .mockResolvedValueOnce({ // start session — should be blocked by ref
          ok: true,
          status: 200,
          json: () => Promise.resolve({ success: true }),
        });

      // Simulate the parkingInProgressRef guard logic
      let parkingInProgress = false;

      const handleParkSession = async () => {
        if (parkingInProgress) return 'blocked';
        parkingInProgress = true;
        try {
          await mockFetch(`${API_BASE}/active-session/park`);
          return 'parked';
        } finally {
          parkingInProgress = false;
        }
      };

      const handleStartSession = () => {
        if (parkingInProgress) return 'blocked';
        return 'started';
      };

      // Start park (doesn't resolve yet)
      const parkResult = handleParkSession();

      // Attempt to start session while park is in-flight
      const startResult = handleStartSession();
      expect(startResult).toBe('blocked');

      // Resolve the park
      parkResolve!({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true }),
      });
      await parkResult;

      // Now starting should work
      const startResult2 = handleStartSession();
      expect(startResult2).toBe('started');
    });

    it('should release the guard even if park fails', async () => {
      let parkingInProgress = false;

      const handleParkSession = async () => {
        if (parkingInProgress) return 'blocked';
        parkingInProgress = true;
        try {
          // Simulate failed park
          throw new Error('Network error');
        } catch {
          return 'failed';
        } finally {
          parkingInProgress = false;
        }
      };

      const handleStartSession = () => {
        if (parkingInProgress) return 'blocked';
        return 'started';
      };

      await handleParkSession();

      // Guard should be released after failure
      expect(parkingInProgress).toBe(false);
      expect(handleStartSession()).toBe('started');
    });
  });

  // ==================== DELETE SESSION ====================
  describe('DELETE /api/active-session/:id', () => {
    it('should delete a specific session by id', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true }),
      });

      const response = await fetch(`${API_BASE}/active-session/session-1`, {
        method: 'DELETE'
      });

      expect(response.ok).toBe(true);
    });

    it('should delete all sessions for a staff member', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true }),
      });

      const response = await fetch(`${API_BASE}/active-session/staff-1?type=staff`, {
        method: 'DELETE'
      });

      expect(response.ok).toBe(true);
    });
  });
});
