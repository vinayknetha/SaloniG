/**
 * Passcode Persistence Utility
 * Tracks users who have skipped passcode setup and manages passcode-related local state
 */

const PASSCODE_SKIP_KEY = 'salonmate_passcode_skip';
const SKIP_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

interface SkippedSetup {
  userId: string;
  skippedAt: number;
  expiresAt: number;
}

interface PasscodeSkipStorage {
  skipped: SkippedSetup[];
}

/**
 * Get the storage object
 */
function getStorage(): PasscodeSkipStorage {
  try {
    const stored = localStorage.getItem(PASSCODE_SKIP_KEY);
    if (!stored) return { skipped: [] };
    return JSON.parse(stored);
  } catch {
    return { skipped: [] };
  }
}

/**
 * Save the storage object
 */
function saveStorage(storage: PasscodeSkipStorage): void {
  try {
    localStorage.setItem(PASSCODE_SKIP_KEY, JSON.stringify(storage));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Clean up expired entries
 */
function cleanupExpired(storage: PasscodeSkipStorage): PasscodeSkipStorage {
  const now = Date.now();
  return {
    skipped: storage.skipped.filter(s => s.expiresAt > now)
  };
}

/**
 * Check if user has skipped passcode setup recently
 */
export function hasSkippedPasscodeSetup(userId: string): boolean {
  const storage = cleanupExpired(getStorage());
  saveStorage(storage); // Save cleaned up version
  return storage.skipped.some(s => s.userId === userId);
}

/**
 * Mark user as having skipped passcode setup
 */
export function markPasscodeSetupSkipped(userId: string): void {
  const storage = cleanupExpired(getStorage());

  // Remove existing entry for this user
  storage.skipped = storage.skipped.filter(s => s.userId !== userId);

  // Add new entry
  const now = Date.now();
  storage.skipped.push({
    userId,
    skippedAt: now,
    expiresAt: now + SKIP_DURATION
  });

  saveStorage(storage);
}

/**
 * Clear skip status for a user (e.g., when they set up passcode)
 */
export function clearPasscodeSkipStatus(userId: string): void {
  const storage = getStorage();
  storage.skipped = storage.skipped.filter(s => s.userId !== userId);
  saveStorage(storage);
}

/**
 * Clear all skip statuses
 */
export function clearAllPasscodeSkipStatuses(): void {
  localStorage.removeItem(PASSCODE_SKIP_KEY);
}

// ============================================================================
// Recognized Device Storage
// ============================================================================

const RECOGNIZED_USER_KEY = 'salonmate_recognized_user';

interface RecognizedUser {
  userId: string;
  displayName: string;
  hasPasscode: boolean;
  lastSeen: number;
}

/**
 * Get the recognized user for this device (if any)
 */
export function getRecognizedUser(): RecognizedUser | null {
  try {
    const stored = localStorage.getItem(RECOGNIZED_USER_KEY);
    if (!stored) return null;
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

/**
 * Save recognized user info
 */
export function saveRecognizedUser(user: Omit<RecognizedUser, 'lastSeen'>): void {
  try {
    const data: RecognizedUser = {
      ...user,
      lastSeen: Date.now()
    };
    localStorage.setItem(RECOGNIZED_USER_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Update last seen timestamp
 */
export function updateRecognizedUserLastSeen(): void {
  const user = getRecognizedUser();
  if (user) {
    user.lastSeen = Date.now();
    localStorage.setItem(RECOGNIZED_USER_KEY, JSON.stringify(user));
  }
}

/**
 * Clear recognized user
 */
export function clearRecognizedUser(): void {
  localStorage.removeItem(RECOGNIZED_USER_KEY);
}

/**
 * Update recognized user's passcode status
 */
export function updateRecognizedUserPasscodeStatus(hasPasscode: boolean): void {
  const user = getRecognizedUser();
  if (user) {
    user.hasPasscode = hasPasscode;
    localStorage.setItem(RECOGNIZED_USER_KEY, JSON.stringify(user));
  }
}
