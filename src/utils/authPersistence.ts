const AUTH_KEY = 'salonmate_auth';
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

interface StoredAuth {
  userId: string;
  staffId: string;
  businessId: string;
  storeId: string;
  storeName: string;
  userName: string;
  role: string;
  loginTime: number;
  expiresAt: number;
  hasPasscode?: boolean;
  deviceRegistered?: boolean;
}

export const AuthPersistence = {
  save(auth: Omit<StoredAuth, 'loginTime' | 'expiresAt'>): void {
    const now = Date.now();
    const data: StoredAuth = {
      ...auth,
      loginTime: now,
      expiresAt: now + SESSION_DURATION
    };
    localStorage.setItem(AUTH_KEY, JSON.stringify(data));
  },

  restore(): StoredAuth | null {
    try {
      const stored = localStorage.getItem(AUTH_KEY);
      if (!stored) return null;
      return JSON.parse(stored);
    } catch {
      return null;
    }
  },

  clear(): void {
    localStorage.removeItem(AUTH_KEY);
  },

  isValid(auth: StoredAuth): boolean {
    return auth.expiresAt > Date.now();
  },

  extendSession(): void {
    const auth = this.restore();
    if (auth) {
      auth.expiresAt = Date.now() + SESSION_DURATION;
      localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    }
  },

  updatePasscodeStatus(hasPasscode: boolean): void {
    const auth = this.restore();
    if (auth) {
      auth.hasPasscode = hasPasscode;
      localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    }
  },

  updateDeviceRegistered(registered: boolean): void {
    const auth = this.restore();
    if (auth) {
      auth.deviceRegistered = registered;
      localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    }
  }
};
