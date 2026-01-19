/**
 * Session Persistence Utility
 *
 * Provides offline-first session storage with automatic sync to server.
 * - Saves to localStorage immediately for failsafe
 * - Attempts to sync to server
 * - Tracks sync status
 * - Auto-syncs when network resumes
 */

import { ActiveSession } from '../../types';

const STORAGE_KEY = 'salonmate_active_session';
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
      // Update localStorage with synced status
      saveToLocalStorage(session, staffId, storeId, 'synced');
      console.log('[SessionPersistence] Synced to server successfully');
      return { success: true };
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
 * Delete session from server
 */
export async function deleteFromServer(staffId: string): Promise<SyncResult> {
  try {
    const response = await fetch(`/api/active-session/${staffId}`, {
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
 * Fetch session from server
 */
export async function fetchFromServer(staffId: string): Promise<ActiveSession | null> {
  try {
    const response = await fetch(`/api/active-session/${staffId}`);
    if (response.ok) {
      const data = await response.json();
      if (data.session) {
        console.log('[SessionPersistence] Fetched from server');
        return data.session;
      }
    }
    return null;
  } catch (error) {
    console.error('[SessionPersistence] Failed to fetch from server:', error);
    return null;
  }
}

/**
 * Restore session - checks server first, falls back to localStorage
 */
export async function restoreSession(staffId: string): Promise<{
  session: ActiveSession | null;
  source: 'server' | 'local' | 'none';
  needsSync: boolean;
}> {
  // Try server first
  const serverSession = await fetchFromServer(staffId);
  if (serverSession) {
    // Update localStorage with server data
    const storeId = serverSession.storeId || '';
    saveToLocalStorage(serverSession, staffId, storeId, 'synced');
    return { session: serverSession, source: 'server', needsSync: false };
  }

  // Fall back to localStorage
  const localData = loadFromLocalStorage();
  if (localData && localData.staffId === staffId) {
    const needsSync = localData.syncStatus !== 'synced';
    return { session: localData.session, source: 'local', needsSync };
  }

  return { session: null, source: 'none', needsSync: false };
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
