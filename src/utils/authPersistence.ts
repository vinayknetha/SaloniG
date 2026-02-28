const AUTH_KEY = 'salonmate_auth';
const IMPERSONATION_KEY = 'salonmate_impersonation';
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days
const IMPERSONATION_DURATION = 60 * 60 * 1000; // 1 hour

interface StoredAuth {
  userId: string;
  staffId: string;
  businessId: string;
  storeId: string;
  storeName: string;
  userName: string;
  role: string;
  roles?: string[];
  loginTime: number;
  expiresAt: number;
  hasPasscode?: boolean;
  deviceRegistered?: boolean;
  canOpenStore?: boolean;
  canCloseStore?: boolean;
}

interface ImpersonationState {
  isActive: boolean;
  mode: 'view_only' | 'full_access';
  sessionId: string;
  startedAt: number;
  expiresAt: number;
  originalSuperAdmin: {
    userId: string;
    staffId: string;
    displayName: string;
    role: string;
  };
  impersonatedUser: {
    userId: string;
    staffId: string;
    displayName: string;
    businessId: string;
    businessName?: string;
    storeId?: string;
    storeName?: string;
    role: string;
    roles: string[];
  };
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
  },

  // Impersonation methods
  saveImpersonation(state: Omit<ImpersonationState, 'startedAt' | 'expiresAt'>): void {
    const now = Date.now();
    const data: ImpersonationState = {
      ...state,
      startedAt: now,
      expiresAt: now + IMPERSONATION_DURATION
    };
    localStorage.setItem(IMPERSONATION_KEY, JSON.stringify(data));
  },

  restoreImpersonation(): ImpersonationState | null {
    try {
      const stored = localStorage.getItem(IMPERSONATION_KEY);
      if (!stored) return null;
      const data = JSON.parse(stored) as ImpersonationState;

      // Check if impersonation session has expired
      if (data.expiresAt < Date.now()) {
        this.clearImpersonation();
        return null;
      }

      return data;
    } catch {
      return null;
    }
  },

  clearImpersonation(): void {
    localStorage.removeItem(IMPERSONATION_KEY);
  },

  isImpersonating(): boolean {
    const state = this.restoreImpersonation();
    return state?.isActive === true;
  },

  getImpersonationMode(): 'view_only' | 'full_access' | null {
    const state = this.restoreImpersonation();
    return state?.mode || null;
  },

  extendImpersonation(): void {
    const state = this.restoreImpersonation();
    if (state) {
      state.expiresAt = Date.now() + IMPERSONATION_DURATION;
      localStorage.setItem(IMPERSONATION_KEY, JSON.stringify(state));
    }
  }
};

export type { ImpersonationState };
