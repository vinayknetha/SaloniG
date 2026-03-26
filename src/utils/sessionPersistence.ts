/**
 * Session Persistence Utility
 *
 * Provides offline-first session storage with automatic sync to server.
 * Supports multiple sessions (active + parked) per staff.
 */

import { ActiveSession } from '../../types';

const STORAGE_KEY = 'salonmate_active_session';
const PARKED_STORAGE_KEY = 'salonmate_parked_sessions';
const SYNC_STATUS_KEY = 'salonmate_session_sync_status';

interface StoredSession {
  session: ActiveSession;
  staffId: string;
  storeId: string;
  lastUpdated: number;
  syncStatus: 'synced' | 'pending' | 'failed';
}

interface SyncResult {
  success: boolean;
  error?: string;
  sessionId?: string;
}

/**
 * Save session to localStorage
 */
export function saveToLocalStorage(
  session: ActiveSession,
  staffId: string,
  storeId: string,
  syncStatus: 'synced' | 'pending' | 'failed' = 'pending'
): void {
  try {
    const stored: StoredSession = {
      session,
      staffId,
      storeId,
      lastUpdated: Date.now(),
      syncStatus
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    console.log('[SessionPersistence] Saved to localStorage:', syncStatus);
  } catch (error) {
    console.error('[SessionPersistence] Failed to save to localStorage:', error);
  }
}

/**
 * Save parked sessions to localStorage
 */
export function saveParkedToLocalStorage(
  sessions: ActiveSession[],
  staffId: string
): void {
  try {
    localStorage.setItem(PARKED_STORAGE_KEY, JSON.stringify({ sessions, staffId, lastUpdated: Date.now() }));
    console.log('[SessionPersistence] Saved parked sessions to localStorage:', sessions.length);
  } catch (error) {
    console.error('[SessionPersistence] Failed to save parked sessions:', error);
  }
}

/**
 * Load parked sessions from localStorage
 */
export function loadParkedFromLocalStorage(staffId: string): ActiveSession[] {
  try {
    const stored = localStorage.getItem(PARKED_STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (parsed.staffId !== staffId) return [];
    return parsed.sessions || [];
  } catch (error) {
    console.error('[SessionPersistence] Failed to load parked sessions:', error);
    return [];
  }
}

/**
 * Load session from localStorage
 */
export function loadFromLocalStorage(): StoredSession | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;

    const parsed: StoredSession = JSON.parse(stored);
    console.log('[SessionPersistence] Loaded from localStorage:', parsed.syncStatus);
    return parsed;
  } catch (error) {
    console.error('[SessionPersistence] Failed to load from localStorage:', error);
    return null;
  }
}

/**
 * Clear session from localStorage
 */
export function clearLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SYNC_STATUS_KEY);
    console.log('[SessionPersistence] Cleared localStorage');
  } catch (error) {
    console.error('[SessionPersistence] Failed to clear localStorage:', error);
  }
}

/**
 * Clear all sessions (active + parked) from localStorage
 */
export function clearAllLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PARKED_STORAGE_KEY);
    localStorage.removeItem(SYNC_STATUS_KEY);
    console.log('[SessionPersistence] Cleared all session localStorage');
  } catch (error) {
    console.error('[SessionPersistence] Failed to clear all localStorage:', error);
  }
}

/**
 * Check if there's a pending session that needs sync
 */
export function hasPendingSession(): boolean {
  const stored = loadFromLocalStorage();
  return stored !== null && stored.syncStatus !== 'synced';
}

/**
 * Sync session to server
 */
export async function syncToServer(
  session: ActiveSession,
  staffId: string,
  storeId: string
): Promise<SyncResult> {
  try {
    const response = await fetch('/api/active-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        staffId,
        storeId,
        sessionId: session.id && !session.id.startsWith('session_') ? session.id : undefined,
        clientId: (session.client?.id?.startsWith('walk_') || session.client?.id?.startsWith('guest_') || session.client?.isGuest) ? null : session.client?.id,
        clientName: session.client?.name,
        clientPhone: session.client?.phone,
        clientEmail: session.client?.email,
        clientGender: session.client?.gender,
        sessionType: session.type,
        services: session.services,
        startTime: session.startTime,
        totalAmount: session.totalAmount || 0,
        tipAmount: session.tipAmount || 0,
        splitPayments: session.splitPayments
      })
    });

    if (response.ok) {
      const data = await response.json();
      // Update session ID with server-generated UUID if available
      if (data.sessionId && session.id !== data.sessionId) {
        session.id = data.sessionId;
        console.log('[SessionPersistence] Updated session ID to server UUID:', data.sessionId);
      }
      saveToLocalStorage(session, staffId, storeId, 'synced');
      console.log('[SessionPersistence] Synced to server successfully');
      return { success: true, sessionId: data.sessionId };
    } else {
      const error = await response.json();
      console.error('[SessionPersistence] Server sync failed:', error);
      saveToLocalStorage(session, staffId, storeId, 'failed');
      return { success: false, error: error.message || 'Server error' };
    }
  } catch (error: any) {
    console.error('[SessionPersistence] Network error during sync:', error);
    saveToLocalStorage(session, staffId, storeId, 'pending');
    return { success: false, error: 'Network error' };
  }
}

/**
 * Park a session on server
 */
export async function parkSessionOnServer(sessionId: string, staffId: string): Promise<SyncResult> {
  try {
    const response = await fetch('/api/active-session/park', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, staffId })
    });
    if (response.ok) {
      return { success: true };
    }
    const error = await response.json();
    return { success: false, error: error.error || 'Failed to park session' };
  } catch (error: any) {
    return { success: false, error: 'Network error' };
  }
}

/**
 * Resume a parked session on server
 */
export async function resumeSessionOnServer(sessionId: string, staffId: string): Promise<SyncResult> {
  try {
    const response = await fetch('/api/active-session/resume', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, staffId })
    });
    if (response.ok) {
      return { success: true };
    }
    const error = await response.json();
    return { success: false, error: error.error || 'Failed to resume session' };
  } catch (error: any) {
    return { success: false, error: 'Network error' };
  }
}

/**
 * Delete session from server by session ID or staff ID
 */
export async function deleteFromServer(id: string): Promise<SyncResult> {
  try {
    const response = await fetch(`/api/active-session/${id}`, {
      method: 'DELETE'
    });

    if (response.ok) {
      clearLocalStorage();
      console.log('[SessionPersistence] Deleted from server');
      return { success: true };
    } else {
      return { success: false, error: 'Failed to delete from server' };
    }
  } catch (error: any) {
    console.error('[SessionPersistence] Network error during delete:', error);
    return { success: false, error: 'Network error' };
  }
}

/**
 * Fetch sessions from server (active + parked)
 */
export async function fetchFromServer(staffId: string): Promise<{ activeSession: ActiveSession | null; parkedSessions: ActiveSession[] }> {
  try {
    const response = await fetch(`/api/active-session/${staffId}`);
    if (response.ok) {
      const data = await response.json();
      console.log('[SessionPersistence] Fetched from server');
      return {
        activeSession: data.session || null,
        parkedSessions: data.parkedSessions || []
      };
    }
    return { activeSession: null, parkedSessions: [] };
  } catch (error) {
    console.error('[SessionPersistence] Failed to fetch from server:', error);
    return { activeSession: null, parkedSessions: [] };
  }
}

/**
 * Restore session - checks server first, falls back to localStorage
 */
export async function restoreSession(staffId: string): Promise<{
  session: ActiveSession | null;
  parkedSessions: ActiveSession[];
  source: 'server' | 'local' | 'none';
  needsSync: boolean;
}> {
  // Try server first
  const serverData = await fetchFromServer(staffId);
  if (serverData.activeSession || serverData.parkedSessions.length > 0) {
    if (serverData.activeSession) {
      const storeId = serverData.activeSession.storeId || '';
      saveToLocalStorage(serverData.activeSession, staffId, storeId, 'synced');
    }
    if (serverData.parkedSessions.length > 0) {
      saveParkedToLocalStorage(serverData.parkedSessions, staffId);
    }
    return { session: serverData.activeSession, parkedSessions: serverData.parkedSessions, source: 'server', needsSync: false };
  }

  // Fall back to localStorage
  const localData = loadFromLocalStorage();
  if (localData && localData.staffId === staffId) {
    const needsSync = localData.syncStatus !== 'synced';
    const parked = loadParkedFromLocalStorage(staffId);
    return { session: localData.session, parkedSessions: parked, source: 'local', needsSync };
  }

  return { session: null, parkedSessions: [], source: 'none', needsSync: false };
}

/**
 * Sync pending session when network resumes
 */
export async function syncPendingSession(): Promise<SyncResult> {
  const localData = loadFromLocalStorage();
  if (!localData || localData.syncStatus === 'synced') {
    return { success: true };
  }

  console.log('[SessionPersistence] Syncing pending session...');
  return syncToServer(localData.session, localData.staffId, localData.storeId);
}

/**
 * Network status monitor - auto-sync when online
 */
let networkListenerAttached = false;

export function attachNetworkListener(onSync?: (result: SyncResult) => void): void {
  if (networkListenerAttached) return;

  const handleOnline = async () => {
    console.log('[SessionPersistence] Network online - checking for pending sync');
    if (hasPendingSession()) {
      const result = await syncPendingSession();
      onSync?.(result);
    }
  };

  window.addEventListener('online', handleOnline);
  networkListenerAttached = true;
  console.log('[SessionPersistence] Network listener attached');
}

/**
 * Check if currently online
 */
export function isOnline(): boolean {
  return navigator.onLine;
}
