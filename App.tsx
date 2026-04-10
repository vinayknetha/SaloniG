import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { BarberState, BarberStatus, Client, ActiveSession, PaymentMethod, Employee, SessionType, Store, CashRequest, CashOp, ClientCategory, ClientGender, Tenant } from './types';
import { ClockPanel } from './components/ClockPanel';
import { ClientSearch } from './components/ClientSearch';
import { ActiveSessionView } from './components/ActiveSessionView';
import { ParkedSessionsBar } from './components/ParkedSessionsBar';
import { HistoryView } from './components/HistoryView';
import { LoginPage } from './components/LoginPage';
import { StoreManagement } from './components/StoreManagement';
import { StaffManagement } from './components/StaffManagement';
import { CashManagement } from './components/CashManagement';
import { SalaryHistory } from './components/SalaryHistory';
import { LeaveApplication } from './components/LeaveApplication';
import { ClientPortal } from './components/ClientPortal';
import { PublicLandingPage } from './components/PublicLandingPage';
import { FeaturesPage } from './components/FeaturesPage';
import { PricingPage } from './components/PricingPage';
import { SubscriptionPage } from './components/SubscriptionPage';
import { StoreSessionFixer } from './components/StoreSessionFixer';
import { CampaignCreator } from './components/CampaignCreator';
import { BillingFixer } from './components/BillingFixer';
import { StoreServicesDisplay } from './components/StoreServicesDisplay';
import { PublicStorePage } from './components/PublicStorePage';
import { ManageStorePage } from './components/ManageStorePage';
import { AppointmentsDashboard } from './components/AppointmentsDashboard';
import { StoreOpenDashboard } from './components/StoreOpenDashboard';
import { OwnerPanel } from './components/OwnerPanel';
import { ManagerPanel } from './components/ManagerPanel';
import { BarberPanel } from './components/BarberPanel';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { NotificationSettings } from './components/NotificationSettings';
import { RewardsSettings } from './components/RewardsSettings';
import { DiscountSettings } from './components/DiscountSettings';
import { SupportSettings } from './components/SupportSettings';
import { SystemSettings } from './components/SystemSettings';
import { ExpenseCategorySettings } from './components/ExpenseCategorySettings';
import { LiveTrackingMap } from './components/LiveTrackingMap';
import { FirstArrivalStoreOpen } from './components/FirstArrivalStoreOpen';
import { ServicesList } from './components/ServicesList';
import { ServicesCatalog } from './components/ServicesCatalog';
import { ProductsCatalog } from './components/ProductsCatalog';
import { ProductsList } from './components/ProductsList';
import { ProductSales } from './components/ProductSales';
import { CreditReport } from './components/CreditReport';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { GeofenceExitPrompt, useGeofenceExitMonitor } from './components/GeofenceExitPrompt';
import { useLocationTracking } from './src/hooks/useLocationTracking';
import { useToast, useData } from './src/contexts';
import { isSameDay } from './utils/date';
import * as SessionPersistence from './src/utils/sessionPersistence';
import { AuthPersistence } from './src/utils/authPersistence';
import { Scissors, ClipboardList, CheckCircle, History as HistoryIcon, LayoutDashboard, LogOut, User, ChevronDown, ChevronRight, BarChart3, Repeat, Store as StoreIcon, Users, Wallet, Globe, ArrowRight as ArrowRightIcon, Bell, Star, Calendar, DoorOpen, ShieldCheck, Settings, MapPin, Loader2, Smartphone, Lightbulb, LightbulbOff, Clock, X, BookOpen, Activity, Briefcase, IndianRupee, TrendingUp, HandCoins, Banknote, Package, ShoppingBag, CreditCard, CalendarX2, Truck } from 'lucide-react';
import { ForgotPassword } from './components/auth/ForgotPassword';
import { ResetPassword } from './components/auth/ResetPassword';
import { AcceptInvite } from './components/auth/AcceptInvite';
import { PasscodeSetup } from './components/auth/PasscodeSetup';
import { PasscodeLogin } from './components/auth/PasscodeLogin';
import { SecuritySettings } from './components/auth/SecuritySettings';
import { TenantOnboarding } from './components/onboarding/TenantOnboarding';
import { PostLoginOnboarding } from './components/onboarding/PostLoginOnboarding';
import { UserProfile } from './components/profile/UserProfile';
import { NotificationBell } from './components/NotificationBell';
import { ImpersonationBanner } from './components/ImpersonationBanner';
import { CustomerKiosk } from './components/CustomerKiosk';
import { HelpCenter } from './components/HelpCenter';
import { StaffDailySummary } from './components/StaffDailySummary';
import { PaymentReport } from './components/PaymentReport';
import { ProfitLossReport } from './components/ProfitLossReport';
import { OwnerDailyReport } from './components/OwnerDailyReport';
import { ExpensesReport } from './components/ExpensesReport';
import { StaffAdvanceReport } from './components/StaffAdvanceReport';
import { StaffPerformanceReport } from './components/StaffPerformanceReport';
import { ClientDirectory } from './components/ClientDirectory';
import { VendorDirectory } from './components/VendorDirectory';
import { StoreInsights } from './components/StoreInsights';
import { StaffGlance } from './components/StaffGlance';
import { ShiftSummaryModal } from './components/ShiftSummaryModal';
import { getDeviceFingerprint } from './src/utils/deviceFingerprint';
import { hasSkippedPasscodeSetup, saveRecognizedUser, getRecognizedUser, clearRecognizedUser } from './src/utils/passcodePersistence';
import type { ImpersonationState } from './src/utils/authPersistence';

type ViewMode = 'dashboard' | 'history' | 'activity' | 'work' | 'stores' | 'staff' | 'cash' | 'cashAdvances' | 'storeExpenses' | 'appointments' | 'storeOpen' | 'superadmin' | 'settings' | 'liveTracking' | 'services' | 'servicesCatalog' | 'productsCatalog' | 'products' | 'profile' | 'help' | 'staffDailySummary' | 'paymentReport' | 'ownerDailyReport' | 'expensesReport' | 'staffAdvanceReport' | 'staffPerformanceReport' | 'clientDirectory' | 'vendorDirectory' | 'storeInsights' | 'staff-glance' | 'subscription' | 'storeFixer' | 'campaigns' | 'fixBilling' | 'storePage' | 'productSales' | 'creditReport';
type AppMode = 'landing' | 'staff' | 'client' | 'kiosk' | 'register' | 'features' | 'pricing' | 'store-page';
type AuthView = 'login' | 'forgot-password' | 'reset-password' | 'accept-invite' | 'signup';

// Error Boundary to catch render errors and prevent blank screens
class AppErrorBoundary extends React.Component<
  { children: React.ReactNode; onReset?: () => void },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode; onReset?: () => void }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[AppErrorBoundary] Render error caught:', error);
    console.error('[AppErrorBoundary] Component stack:', errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 max-w-md w-full text-center">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Something went wrong</h2>
            <p className="text-slate-400 text-sm mb-6">
              The page encountered an error. Please try refreshing.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                this.props.onReset?.();
                window.location.reload();
              }}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-6 rounded-xl transition-colors"
            >
              Refresh Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const App: React.FC = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const toast = useToast();
  const { storeStatus: dataContextStoreStatus } = useData();
  const [appMode, setAppMode] = useState<AppMode>('landing');
  const [authView, setAuthView] = useState<AuthView>('login');
  const [authToken, setAuthToken] = useState<string>('');
  const [selectedLandingStore, setSelectedLandingStore] = useState<Store | null>(null);
  const [servicesDisplayStore, setServicesDisplayStore] = useState<Store | null>(null);
  const [storePageStore, setStorePageStore] = useState<Store | null>(null);
  const [sessionRestoring, setSessionRestoring] = useState(true);

  // Passcode login states
  const [showPasscodeLogin, setShowPasscodeLogin] = useState(false);
  const [showPasscodeSetup, setShowPasscodeSetup] = useState(false);
  const [showSecuritySettings, setShowSecuritySettings] = useState(false);
  const [recognizedUser, setRecognizedUser] = useState<{ userId: string; displayName: string; hasPasscode: boolean } | null>(null);
  const [pendingLoginUser, setPendingLoginUser] = useState<Employee | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingMeta, setOnboardingMeta] = useState<{ businessId: string; storeId: string; businessScale: string }>({ businessId: '', storeId: '', businessScale: 'solo' });

  // Theme state (dark by default)
  const [isDarkTheme, setIsDarkTheme] = useState(() => {
    const saved = localStorage.getItem('salonmate-theme');
    return saved !== 'light';
  });

  // Apply theme to document
  useEffect(() => {
    localStorage.setItem('salonmate-theme', isDarkTheme ? 'dark' : 'light');
    if (isDarkTheme) {
      document.documentElement.classList.remove('light-theme');
    } else {
      document.documentElement.classList.add('light-theme');
    }
  }, [isDarkTheme]);

  // Check URL for store page routes (/:city/:storeName) and auth tokens on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const resetToken = urlParams.get('reset-token');
    const inviteToken = urlParams.get('invite-token');

    if (resetToken) {
      setAuthToken(resetToken);
      setAuthView('reset-password');
      setAppMode('staff');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (inviteToken) {
      setAuthToken(inviteToken);
      setAuthView('accept-invite');
      setAppMode('staff');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else {
      // Check for /:city/:storeName URL pattern
      const path = window.location.pathname;
      const segments = path.split('/').filter(Boolean);
      if (segments.length === 2 && !['features', 'pricing', 'register'].includes(segments[0])) {
        const [city, storeSlug] = segments;
        fetch(`/api/store-page/resolve/${encodeURIComponent(city)}/${encodeURIComponent(storeSlug)}`)
          .then(r => r.ok ? r.json() : null)
          .then(data => {
            if (data?.storeId) {
              setStorePageStore({ id: data.storeId, storeId: data.storeId, name: data.name } as any);
              setAppMode('store-page');
            }
          })
          .catch(() => {});
      }
    }
  }, []);

  // Handle browser back/forward for store page URLs
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path === '/' || path === '') {
        setStorePageStore(null);
        setAppMode('landing');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Check for device recognition for passcode login (7-day expiry)
  useEffect(() => {
    const checkDeviceRecognition = async () => {
      // Don't check if URL has auth tokens
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('reset-token') || urlParams.get('invite-token')) {
        return;
      }

      try {
        const fingerprint = await getDeviceFingerprint();
        // Use the new recognize endpoint that checks 7-day expiry
        const response = await fetch(`/api/auth/device/recognize?fingerprint=${fingerprint}`);

        if (response.ok) {
          const data = await response.json();
          if (data.data?.recognized && data.data?.user) {
            // Device recognized within 7 days - show passcode login directly
            const user = data.data.user;
            setRecognizedUser({
              userId: user.userId,
              displayName: user.displayName,
              hasPasscode: true
            });
            saveRecognizedUser({
              userId: user.userId,
              displayName: user.displayName,
              hasPasscode: true
            });
            // Auto-show passcode login for quick access
            setShowPasscodeLogin(true);
          } else if (data.data?.reason === 'expired') {
            // Device known but last login > 7 days ago - require full password
            // Don't set recognizedUser, user will see normal login form
            console.log('Device recognized but session expired (>7 days). Requiring password.');
          }
          // For 'unknown' or 'no_passcode' reasons, just show normal login
        }
      } catch (error) {
        console.error('Device recognition check failed:', error);
      }
    };

    checkDeviceRecognition();
  }, []);

  // Restore auth session on app load
  useEffect(() => {
    const restoreAuthSession = async () => {
      const storedAuth = AuthPersistence.restore();

      if (!storedAuth) {
        setSessionRestoring(false);
        return;
      }

      if (!AuthPersistence.isValid(storedAuth)) {
        AuthPersistence.clear();
        setSessionRestoring(false);
        return;
      }

      try {
        // Verify session with server by fetching staff data
        const response = await fetch(`/api/staff/${storedAuth.staffId}?businessId=${storedAuth.businessId}`);

        if (response.ok) {
          const staffData = await response.json();

          // Restore any active session from before refresh/logout
          let restoredSession: ActiveSession | undefined;
          let restoredParkedSessions: ActiveSession[] = [];
          try {
            console.log('Restoring active session for staffId:', storedAuth.staffId);
            const { session, parkedSessions, source, needsSync } = await SessionPersistence.restoreSession(storedAuth.staffId);
            if (session) {
              // Check if session is from today (prevent restoring stale sessions)
              const sessionDate = new Date(session.startTime).toDateString();
              const today = new Date().toDateString();

              if (sessionDate !== today) {
                // Stale session from previous day - clear it
                console.log('Clearing stale session from:', sessionDate);
                await SessionPersistence.deleteFromServer(storedAuth.staffId);
                SessionPersistence.clearLocalStorage();
              } else {
                restoredSession = session;
                setSelectedClient(session.client || null);
                console.log(`Active session restored from ${source}`, session.client?.name);
                if (source === 'local' && needsSync) {
                  // Try to sync the pending session
                  SessionPersistence.syncPendingSession().catch(err =>
                    console.error('Failed to sync pending session:', err)
                  );
                }
              }
            }
            restoredParkedSessions = parkedSessions || [];
          } catch (error) {
            console.error('Failed to restore active session:', error);
          }

          // Attach network listener for auto-sync
          SessionPersistence.attachNetworkListener();

          // Restore the barber state
          // Use stored roles array if available, otherwise build from role
          const restoredRoles: string[] = storedAuth.roles && storedAuth.roles.length > 0
            ? [...storedAuth.roles]
            : [storedAuth.role];
          // Also include designation if different
          if (staffData.designation && !restoredRoles.includes(staffData.designation)) {
            restoredRoles.push(staffData.designation);
          }

          // Check for active shift during auth restore (prevents IDLE flash)
          let restoredStatus: BarberStatus = BarberStatus.IDLE;
          let shiftState: Record<string, any> = {};
          try {
            const clockRes = await fetch(`/api/clock/status/${storedAuth.staffId}`);
            if (clockRes.ok) {
              const clockResult = await clockRes.json();
              const activeShift = clockResult.data?.activeShift;
              if (activeShift) {
                const breakHoursMs = (activeShift.breakHours || 0) * 60 * 60 * 1000;
                const isOnBreak = activeShift.breakStartTime !== null;
                restoredStatus = isOnBreak ? BarberStatus.ON_BREAK : BarberStatus.CLOCKED_IN;
                shiftState = {
                  shiftStartTime: activeShift.clockInTime,
                  lastClockIn: activeShift.clockInTime,
                  activeClockId: activeShift.clockId,
                  totalBreakTime: breakHoursMs,
                  breakStartTime: isOnBreak ? activeShift.breakStartTime : undefined,
                  breakReason: isOnBreak ? activeShift.breakReason : undefined
                };
                console.log('Shift restored during auth:', isOnBreak ? 'ON_BREAK' : 'CLOCKED_IN');
              }
            }
          } catch (shiftError) {
            console.error('Failed to restore shift during auth:', shiftError);
          }

          setBarber(prev => ({
            ...prev,
            isLoggedIn: true,
            currentUser: {
              id: staffData.userId || storedAuth.staffId || storedAuth.userId,
              staffId: storedAuth.staffId,
              userId: storedAuth.userId,
              businessId: storedAuth.businessId,
              storeId: storedAuth.storeId,
              storeName: storedAuth.storeName,
              name: staffData.displayName || staffData.name || storedAuth.userName,
              role: storedAuth.role,
              roles: restoredRoles,
              canOpenStore: staffData.canOpenStore ?? storedAuth.canOpenStore ?? false,
              canCloseStore: staffData.canCloseStore ?? storedAuth.canCloseStore ?? false
            },
            status: restoredStatus,
            ...shiftState,
            activeSession: restoredSession,
            parkedSessions: restoredParkedSessions
          }));

          setAppMode('staff');
          AuthPersistence.extendSession(); // Extend session on successful restore
        } else if (response.status === 401 || response.status === 403 || response.status === 404) {
          // Only clear auth for genuine auth failures (unauthorized, forbidden, staff not found)
          console.log('Auth session invalid on server, status:', response.status);
          AuthPersistence.clear();
        } else {
          // Server error (500, 503, etc.) - don't log out, restore from local data
          console.warn('Server error during auth validation, restoring from local data. Status:', response.status);
          throw new Error(`Server returned ${response.status}`);
        }
      } catch (error) {
        console.error('Failed to restore session:', error);
        // Network error - still try to restore from local data for offline use

        // Also restore active session from localStorage (offline mode)
        let restoredSession: ActiveSession | undefined;
        try {
          const localData = SessionPersistence.loadFromLocalStorage();
          if (localData && localData.staffId === storedAuth.staffId) {
            // Check if session is from today (prevent restoring stale sessions)
            const sessionDate = new Date(localData.session.startTime).toDateString();
            const today = new Date().toDateString();

            if (sessionDate !== today) {
              // Stale session from previous day - clear it
              console.log('Clearing stale session from localStorage:', sessionDate);
              SessionPersistence.clearLocalStorage();
            } else {
              restoredSession = localData.session;
              setSelectedClient(localData.session.client || null);
              console.log('Active session restored from localStorage (offline)', localData.session.client?.name);
            }
          }
        } catch (sessionError) {
          console.error('Failed to restore active session from localStorage:', sessionError);
        }

        // Attach network listener for auto-sync when back online
        SessionPersistence.attachNetworkListener();

        setBarber(prev => ({
          ...prev,
          isLoggedIn: true,
          currentUser: {
            id: storedAuth.staffId || storedAuth.userId,
            staffId: storedAuth.staffId,
            userId: storedAuth.userId,
            businessId: storedAuth.businessId,
            storeId: storedAuth.storeId,
            storeName: storedAuth.storeName,
            name: storedAuth.userName,
            role: storedAuth.role,
            roles: storedAuth.roles && storedAuth.roles.length > 0 ? storedAuth.roles : [storedAuth.role],
            canOpenStore: storedAuth.canOpenStore ?? false,
            canCloseStore: storedAuth.canCloseStore ?? false
          },
          status: BarberStatus.IDLE,
          activeSession: restoredSession
        }));
        setAppMode('staff');
      } finally {
        setSessionRestoring(false);
      }
    };

    restoreAuthSession();
  }, []);

  // Keep session alive when Chrome mobile resumes a killed tab
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const auth = AuthPersistence.restore();
        if (auth && AuthPersistence.isValid(auth)) {
          AuthPersistence.extendSession();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const [barber, setBarber] = useState<BarberState>({
    isLoggedIn: false,
    status: BarberStatus.IDLE,
    totalBreakTime: 0,
    history: [],
    stores: [],
    staff: [],
    cashRequests: [],
    cashOps: [],
    incomingSessions: [],
    parkedSessions: []
  });

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [businessName, setBusinessName] = useState<string>('');
  const [showCompletionMessage, setShowCompletionMessage] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('dashboard');
  const [settingsTab, setSettingsTab] = useState<'notifications' | 'rewards' | 'discounts' | 'expenses' | 'support' | 'system'>('notifications');
  const [selectedEmployeeForView, setSelectedEmployeeForView] = useState<Employee | null>(null);
  const [selectedStoreIdForMap, setSelectedStoreIdForMap] = useState<string | undefined>(undefined);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const parkingInProgressRef = useRef(false);
  const [myAppointments, setMyAppointments] = useState<any[]>([]);
  const [storeCheckedInAppointments, setStoreCheckedInAppointments] = useState<any[]>([]);
  const [confirmLeftWithoutService, setConfirmLeftWithoutService] = useState<any>(null);
  const [storeOpenStatus, setStoreOpenStatus] = useState<Record<string, boolean>>({});
  const [showStoreClosedModal, setShowStoreClosedModal] = useState(false);
  const [showFirstArrivalModal, setShowFirstArrivalModal] = useState(false);
  const [showClockOutModal, setShowClockOutModal] = useState(false);
  const [showShiftSummary, setShowShiftSummary] = useState(false);
  const [lastShiftData, setLastShiftData] = useState<{
    shiftStartTime?: number;
    shiftEndTime?: number;
    totalBreakTime?: number;
    totalRevenue?: number;
    totalSessions?: number;
    clockId?: string;
  }>({});
  const [pendingClockIn, setPendingClockIn] = useState(false);

  // Location tracking for geofence monitoring
  const employeeStoreId = barber.currentUser?.storeId;
  const locationTracking = useLocationTracking({
    staffId: barber.currentUser?.id || '',
    storeId: employeeStoreId,
    enabled: barber.status === BarberStatus.CLOCKED_IN && !!barber.currentUser?.id,
    onGeofenceExit: (status) => {
      console.log('Geofence exit detected:', status);
    },
    onGeofenceEnter: (status) => {
      console.log('Returned to geofence:', status);
    }
  });

  // Geofence exit monitoring - prompts employee when outside store
  const geofenceMonitor = useGeofenceExitMonitor({
    staffId: barber.currentUser?.id || '',
    storeId: employeeStoreId || '',
    isOnBreak: barber.status === BarberStatus.ON_BREAK,
    isClockedIn: barber.status === BarberStatus.CLOCKED_IN,
    geofenceStatus: locationTracking.geofenceStatus,
    onTakeBreak: () => {
      // Start break when employee chooses to take a break
      setBarber(prev => ({
        ...prev,
        status: BarberStatus.ON_BREAK,
        breakStartTime: Date.now()
      }));
    }
  });

  const [tenants, setTenants] = useState<Tenant[]>([]);

  // Impersonation state
  const [impersonation, setImpersonation] = useState<{
    isActive: boolean;
    mode: 'view_only' | 'full_access' | null;
    sessionId: string | null;
    originalAdmin: {
      userId: string;
      staffId: string;
      displayName: string;
      role: string;
    } | null;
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
    } | null;
  }>({
    isActive: false,
    mode: null,
    sessionId: null,
    originalAdmin: null,
    impersonatedUser: null
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!barber.isLoggedIn || !barber.currentUser?.businessId) return;
      const businessId = barber.currentUser.businessId;
      try {
        const [storesRes, staffRes] = await Promise.all([
          fetch(`/api/stores?businessId=${businessId}`),
          fetch(`/api/staff?businessId=${businessId}`)
        ]);

        const storesJson = storesRes.ok ? await storesRes.json() : { data: [] };
        const staffJson = staffRes.ok ? await staffRes.json() : [];
        const stores = Array.isArray(storesJson) ? storesJson : (storesJson.data || []);
        const staffData = Array.isArray(staffJson) ? staffJson : (staffJson.data || []);

        const staff: Employee[] = staffData.map((s: any) => ({
          id: s.id,
          name: s.displayName || `${s.firstName} ${s.lastName}`,
          role: s.designation || 'Staff',
          roles: s.designation ? [s.designation] : ['Staff'],
          avatar: s.profileImage || s.photoUrl,
          storeId: s.stores?.[0]?.storeId,
          cashAdvanceLimit: s.cashAdvanceLimit,
          ...s
        }));

        // Correct the currentUser's storeId if it's a legacy code instead of UUID
        // UUID pattern: 8-4-4-4-12 hex characters
        const isValidUUID = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

        setBarber(prev => {
          let correctedStoreId = prev.currentUser?.storeId;
          let storeIdWasCorrected = false;

          // If storeId is not a valid UUID, try to find the correct UUID from stores
          if (prev.currentUser?.storeId && !isValidUUID(prev.currentUser.storeId) && stores.length > 0) {
            // Look for a store where legacy id matches the current storeId
            const matchingStore = stores.find((s: any) => s.id === prev.currentUser?.storeId);
            if (matchingStore) {
              correctedStoreId = matchingStore.storeId || matchingStore.id;
            } else {
              // Fallback to first store's UUID
              correctedStoreId = stores[0].storeId || stores[0].id;
            }
            storeIdWasCorrected = true;
          }

          // If no storeId at all, assign the first store's UUID
          if (!correctedStoreId && stores.length > 0) {
            correctedStoreId = stores[0].storeId || stores[0].id;
            storeIdWasCorrected = true;
          }

          // Update stored auth if storeId was corrected
          if (storeIdWasCorrected && correctedStoreId) {
            const storedAuth = AuthPersistence.restore();
            if (storedAuth) {
              storedAuth.storeId = correctedStoreId;
              const storeName = stores.find((s: any) => s.storeId === correctedStoreId || s.id === correctedStoreId)?.name || storedAuth.storeName;
              storedAuth.storeName = storeName;
              AuthPersistence.save(storedAuth);
            }
          }

          return {
            ...prev,
            stores,
            staff,
            currentUser: prev.currentUser ? { ...prev.currentUser, storeId: correctedStoreId } : prev.currentUser
          };
        });
      } catch (error) {
        console.error('Failed to fetch stores/staff from API:', error);
      }
    };
    fetchData();
  }, [barber.isLoggedIn, barber.currentUser?.businessId]);

  // Fetch cash data from API when logged in, and poll every 30s so managers see new requests
  useEffect(() => {
    const fetchCashData = async () => {
      if (!barber.isLoggedIn || !barber.currentUser?.businessId) return;
      const businessId = barber.currentUser.businessId;
      try {
        const [requestsRes, opsRes] = await Promise.all([
          fetch(`/api/cash-requests?businessId=${businessId}`),
          fetch(`/api/cash-ops?businessId=${businessId}`)
        ]);
        const cashRequests = requestsRes.ok ? await requestsRes.json() : [];
        const rawOps = opsRes.ok ? await opsRes.json() : [];
        // performedBy now comes from API (user display_name)
        const cashOps = rawOps.map((op: any) => {
          // Use dateStr for timezone-safe local date parsing
          let date = op.date;
          if (op.dateStr) {
            const [y, m, d] = op.dateStr.split('-').map(Number);
            date = new Date(y, m - 1, d, 12, 0, 0).getTime(); // noon local time
          }
          return { ...op, date, performedBy: op.performedBy || op.recordedBy };
        });
        setBarber(prev => ({ ...prev, cashRequests, cashOps }));
      } catch (error) {
        console.error('Failed to fetch cash data:', error);
      }
    };
    fetchCashData();
    // Poll every 30 seconds so managers/owners see new advance requests from staff
    const interval = setInterval(fetchCashData, 30000);
    return () => clearInterval(interval);
  }, [barber.isLoggedIn, barber.currentUser?.businessId]);

  // Fetch business name from API when businessId changes
  useEffect(() => {
    const fetchBusinessName = async () => {
      if (!barber.isLoggedIn || !barber.currentUser?.businessId) return;
      const businessId = barber.currentUser.businessId;
      try {
        const res = await fetch(`/api/businesses/${businessId}`);
        if (res.ok) {
          const data = await res.json();
          setBusinessName(data.name || data.data?.name || '');
        }
      } catch (error) {
        console.error('Failed to fetch business name:', error);
      }
    };
    fetchBusinessName();
  }, [barber.isLoggedIn, barber.currentUser?.businessId]);

  // Fetch service history from API when logged in
  useEffect(() => {
    const fetchHistory = async () => {
      if (!barber.isLoggedIn || !barber.currentUser?.businessId) return;
      const businessId = barber.currentUser.businessId;
      try {
        const today = new Date().toISOString().split('T')[0];
        const res = await fetch(`/api/service-history?businessId=${businessId}&date=${today}&limit=500`);
        if (res.ok) {
          const result = await res.json();
          const history = Array.isArray(result) ? result : (result.data || []);
          setBarber(prev => ({ ...prev, history }));
        }
      } catch (error) {
        console.error('Failed to fetch service history:', error);
      }
    };
    fetchHistory();
  }, [barber.isLoggedIn, barber.currentUser?.businessId]);

  // Fetch tenants data for Super Admin
  useEffect(() => {
    const fetchTenants = async () => {
      const isSuperAdminUser = barber.currentUser?.role === 'SuperAdmin' || barber.currentUser?.roles?.includes('SuperAdmin');
      if (!barber.isLoggedIn || !isSuperAdminUser) return;

      try {
        const res = await fetch('/api/tenants');
        if (res.ok) {
          const result = await res.json();
          const tenantsData = Array.isArray(result) ? result : (result.data || []);
          // Transform API data to match Tenant interface
          const transformedTenants = tenantsData.map((t: any) => ({
            id: t.businessId || t.id,
            name: t.businessName || t.name,
            contactEmail: t.contactEmail || t.email,
            subscriptionPlan: t.subscriptionPlan || 'BASIC',
            status: t.status || 'ACTIVE',
            joinedAt: t.joinedAt ? new Date(t.joinedAt).getTime() : (t.createdAt ? new Date(t.createdAt).getTime() : Date.now())
          }));
          setTenants(transformedTenants);
        }
      } catch (error) {
        console.error('Failed to fetch tenants:', error);
      }
    };
    fetchTenants();
  }, [barber.isLoggedIn, barber.currentUser?.role, barber.currentUser?.roles]);

  // Fetch global service history for Super Admin
  useEffect(() => {
    const fetchGlobalHistory = async () => {
      const isSuperAdminUser = barber.currentUser?.role === 'SuperAdmin' || barber.currentUser?.roles?.includes('SuperAdmin');
      if (!barber.isLoggedIn || !isSuperAdminUser) return;

      try {
        const res = await fetch('/api/superadmin/global-history?limit=1000');
        if (res.ok) {
          const result = await res.json();
          const history = Array.isArray(result) ? result : (result.data || []);
          setBarber(prev => ({ ...prev, history }));
        }
      } catch (error) {
        console.error('Failed to fetch global service history:', error);
      }
    };
    fetchGlobalHistory();
  }, [barber.isLoggedIn, barber.currentUser?.role, barber.currentUser?.roles]);

  // Fetch global staff and stores for Super Admin
  useEffect(() => {
    const fetchGlobalData = async () => {
      const isSuperAdminUser = barber.currentUser?.role === 'SuperAdmin' || barber.currentUser?.roles?.includes('SuperAdmin');
      if (!barber.isLoggedIn || !isSuperAdminUser) return;

      try {
        const [staffRes, storesRes] = await Promise.all([
          fetch('/api/superadmin/global-staff'),
          fetch('/api/superadmin/global-stores')
        ]);

        if (staffRes.ok) {
          const staffResult = await staffRes.json();
          const staff = Array.isArray(staffResult) ? staffResult : (staffResult.data || []);
          setBarber(prev => ({ ...prev, staff }));
        }

        if (storesRes.ok) {
          const storesResult = await storesRes.json();
          const stores = Array.isArray(storesResult) ? storesResult : (storesResult.data || []);
          setBarber(prev => ({ ...prev, stores }));
        }
      } catch (error) {
        console.error('Failed to fetch global staff/stores:', error);
      }
    };
    fetchGlobalData();
  }, [barber.isLoggedIn, barber.currentUser?.role, barber.currentUser?.roles]);

  // Fetch barber's assigned appointments
  useEffect(() => {
    const fetchMyAppointments = async () => {
      if (!barber.currentUser?.staffId && !barber.currentUser?.id) return;
      if (!barber.currentUser?.businessId) return;
      const staffId = barber.currentUser.staffId || barber.currentUser.id;
      const businessId = barber.currentUser.businessId;
      const today = new Date().toISOString().split('T')[0];
      try {
        const res = await fetch(`/api/appointments?assignedStaffId=${staffId}&date=${today}&statusIn=confirmed,checked_in&businessId=${businessId}`);
        if (res.ok) {
          const appointments = await res.json();
          setMyAppointments(appointments);
        }
      } catch (error) {
        console.error('Failed to fetch my appointments:', error);
      }
    };
    if (barber.isLoggedIn && barber.currentUser) {
      fetchMyAppointments();
      const interval = setInterval(fetchMyAppointments, 30000);
      return () => clearInterval(interval);
    }
  }, [barber.isLoggedIn, barber.currentUser?.id, barber.currentUser?.businessId]);

  // Fetch store-level checked-in appointments (visible to all logged-in staff at the store)
  useEffect(() => {
    const fetchStoreCheckedIn = async () => {
      if (!barber.currentUser?.storeId) return;
      const storeId = barber.currentUser.storeId;
      const today = new Date().toISOString().split('T')[0];
      try {
        const res = await fetch(`/api/appointments?storeId=${storeId}&date=${today}&statusIn=checked_in`);
        if (res.ok) {
          const appointments = await res.json();
          setStoreCheckedInAppointments(appointments);
        }
      } catch (error) {
        console.error('Failed to fetch store checked-in appointments:', error);
      }
    };
    if (barber.isLoggedIn && barber.currentUser) {
      fetchStoreCheckedIn();
      const interval = setInterval(fetchStoreCheckedIn, 30000);
      return () => clearInterval(interval);
    }
  }, [barber.isLoggedIn, barber.currentUser?.storeId]);

  // Sync store open status from DataContext (already polls at 60s interval)
  useEffect(() => {
    if (Object.keys(dataContextStoreStatus).length > 0) {
      setStoreOpenStatus(prev => ({ ...prev, ...dataContextStoreStatus }));
    }
  }, [dataContextStoreStatus]);

  // Close profile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Restore shift from database when user logs in
  useEffect(() => {
    console.log('=== RESTORE SHIFT EFFECT TRIGGERED ===');
    console.log('isLoggedIn:', barber.isLoggedIn, 'currentUser:', barber.currentUser?.id);

    const restoreShift = async () => {
      if (!barber.isLoggedIn || !barber.currentUser) {
        console.log('Skipping restore - not logged in or no user');
        return;
      }

      // Skip if shift was already restored during auth
      if (barber.status !== BarberStatus.IDLE) {
        console.log('Shift already restored, skipping redundant check');
        return;
      }

      const staffId = barber.currentUser.staffId || barber.currentUser.id;
      console.log('Fetching clock status for staffId:', staffId);
      if (!staffId) return;

      try {
        const response = await fetch(`/api/clock/status/${staffId}`);
        if (!response.ok) {
          console.error('Failed to fetch clock status');
          return;
        }

        const result = await response.json();
        console.log('Clock status result:', result);
        const activeShift = result.data?.activeShift;

        if (!activeShift) {
          console.log('No active shift found for this user');
          return;
        }
        console.log('Active shift found, restoring...');

        // Restore the shift state
        const breakHoursMs = (activeShift.breakHours || 0) * 60 * 60 * 1000;
        const isOnBreak = activeShift.breakStartTime !== null;

        setBarber(prev => ({
          ...prev,
          status: isOnBreak ? BarberStatus.ON_BREAK : BarberStatus.CLOCKED_IN,
          shiftStartTime: activeShift.clockInTime,
          lastClockIn: activeShift.clockInTime,
          activeClockId: activeShift.clockId,
          totalBreakTime: breakHoursMs,
          breakStartTime: isOnBreak ? activeShift.breakStartTime : undefined,
          breakReason: isOnBreak ? activeShift.breakReason : undefined
        }));

        console.log('Shift state updated to:', isOnBreak ? 'ON_BREAK' : 'CLOCKED_IN');
        try {
          if (isOnBreak) {
            toast.info('Break Restored', 'Your active break has been restored');
          } else {
            toast.info('Shift Restored', 'Your active shift has been restored');
          }
        } catch (e) {
          console.error('Toast error:', e);
        }
      } catch (error) {
        console.error('Error restoring shift:', error);
      }
    };

    // Small delay to ensure state is fully initialized
    const timer = setTimeout(restoreShift, 100);
    return () => clearTimeout(timer);
  }, [barber.isLoggedIn, barber.currentUser?.id]);

  const handleLogin = async (employee: Employee) => {
    console.log('[handleLogin] Employee received:', {
      id: employee.id,
      staffId: employee.staffId,
      userId: (employee as any).userId,
      name: employee.name,
      email: employee.email
    });
    
    const activeRole = employee.role || (employee.roles && employee.roles.length > 0 ? employee.roles[0] : 'Barber');

    // Get the store ID from the employee's store assignment
    let assignedStoreId = employee.storeId;
    if (!assignedStoreId && employee.stores && employee.stores.length > 0) {
      const primaryStore = employee.stores.find(s => s.assignmentType === 'primary') || employee.stores[0];
      assignedStoreId = primaryStore.storeId;
    }
    // Fallback to first store in system if no assignment
    // Use storeId (UUID) if available, otherwise fall back to id (legacy code)
    if (!assignedStoreId && barber.stores.length > 0) {
      assignedStoreId = barber.stores[0].storeId || barber.stores[0].id;
    }

    // Check for any active session from before logout (server first, localStorage fallback)
    const staffId = employee.staffId || employee.id;
    let restoredSession: ActiveSession | undefined;
    let restoredParkedSessions: ActiveSession[] = [];
    try {
      console.log('Checking for active session for staff:', staffId);
      const { session, parkedSessions, source, needsSync } = await SessionPersistence.restoreSession(staffId);

      if (session) {
        // Check if session is from today (prevent restoring stale sessions from previous days)
        const sessionDate = new Date(session.startTime).toDateString();
        const today = new Date().toDateString();

        if (sessionDate !== today) {
          // Stale session from previous day - clear it
          console.log('Clearing stale session from:', sessionDate);
          await SessionPersistence.deleteFromServer(staffId);
          SessionPersistence.clearLocalStorage();
          toast.warning('Old Session Cleared', 'An incomplete session from a previous day was automatically cleared.');
        } else {
          restoredSession = session;
          setSelectedClient(session.client || null);

          if (source === 'local' && needsSync) {
            toast.info('Session Restored (Offline)', `Your session with ${session.client?.name || 'walk-in'} was restored from local backup. Syncing...`);
            // Try to sync the pending session
            const syncResult = await SessionPersistence.syncPendingSession();
            if (syncResult.success) {
              toast.success('Session Synced', 'Your session has been synced to the server.');
            }
          } else {
            toast.info('Session Restored', `Welcome back! Your session with ${session.client?.name || 'walk-in'} is still active.`);
          }
        }
      }
      restoredParkedSessions = parkedSessions || [];
    } catch (error) {
      console.error('Failed to restore active session:', error);
    }

    // Attach network listener for auto-sync
    SessionPersistence.attachNetworkListener((result) => {
      if (result.success) {
        toast.success('Session Synced', 'Your offline session has been synced to the server.');
      }
    });

    setBarber(prev => ({
      ...prev,
      isLoggedIn: true,
      currentUser: { ...employee, role: activeRole, storeId: assignedStoreId, sessionVersion: (employee as any).sessionVersion || 0 },
      status: BarberStatus.IDLE,
      activeSession: restoredSession,
      parkedSessions: restoredParkedSessions
    }));

    // Save auth for session persistence (only if we have valid identifiers)
    if (staffId) {
      const storeName = barber.stores.find(s => s.id === assignedStoreId || s.storeId === assignedStoreId)?.name || employee.storeName || '';
      // Build full roles array including activeRole and any additional roles from employee
      const fullRoles: string[] = [activeRole];
      if (employee.roles) {
        employee.roles.forEach(r => {
          if (!fullRoles.includes(r)) fullRoles.push(r);
        });
      }
      AuthPersistence.save({
        userId: (employee as any).userId || employee.id || staffId,
        staffId: staffId,
        businessId: employee.businessId,
        storeId: assignedStoreId || '',
        storeName: storeName,
        userName: employee.name || employee.displayName || '',
        role: activeRole,
        roles: fullRoles,
        canOpenStore: employee.canOpenStore || false,
        canCloseStore: employee.canCloseStore || false
      });
    }

    // Set default view based on role
    if (activeRole === 'SuperAdmin' || employee.roles?.includes('SuperAdmin')) {
      setViewMode('superadmin');
    } else {
      setViewMode('dashboard');
    }

    // Check if post-login onboarding is needed
    if (employee.onboardingCompleted === false && activeRole !== 'SuperAdmin') {
      setOnboardingMeta({
        businessId: employee.businessId || '',
        storeId: assignedStoreId || '',
        businessScale: employee.businessScale || 'solo'
      });
      setShowOnboarding(true);
    }

    // Check if user should be prompted to set up passcode
    // Use userId (from users table) for passcode, not id (which is staffId)
    const passcodeUserId = employee.userId || employee.id || staffId;
    if (passcodeUserId && !hasSkippedPasscodeSetup(passcodeUserId)) {
      try {
        const passcodeStatusRes = await fetch(`/api/auth/passcode/status?userId=${passcodeUserId}`);
        if (passcodeStatusRes.ok) {
          const statusData = await passcodeStatusRes.json();
          if (!statusData.data?.hasPasscode) {
            // User doesn't have passcode set up - prompt them
            setPendingLoginUser(employee);
            setShowPasscodeSetup(true);
          }
        }
      } catch (error) {
        console.error('Failed to check passcode status:', error);
      }
    }
  };

  const handleLogout = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    setShowLogoutModal(true);
    setIsProfileMenuOpen(false);
  };

  const confirmLogout = () => {
    // Keep persisted session on server so it can be restored on next login
    // (active sessions like walk-in guests should survive logout/login)

    AuthPersistence.clear(); // Clear stored auth
    setShowLogoutModal(false);
    setAppMode('landing'); // Return to landing page
    setSelectedClient(null);
    setStoreCheckedInAppointments([]);
    setMyAppointments([]);
    setBarber(prev => ({
      ...prev,
      isLoggedIn: false,
      status: BarberStatus.IDLE,
      totalBreakTime: 0,
      history: [],
      activeSession: undefined,
      currentUser: undefined
    }));
    setViewMode('dashboard');
  };

  // Impersonation handlers
  const handleImpersonate = async (userId: string, mode: 'view_only' | 'full_access') => {
    if (!barber.currentUser) return;

    try {
      const response = await fetch('/api/superadmin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          superAdminUserId: barber.currentUser.id || barber.currentUser.staffId,
          userId,
          mode
        })
      });

      if (!response.ok) {
        const error = await response.json();
        toast.error('Impersonation Failed', error.message || 'Failed to start impersonation');
        return;
      }

      const result = await response.json();
      const data = result.data;

      // Save original admin info
      const originalAdmin = {
        userId: barber.currentUser.id || barber.currentUser.staffId || '',
        staffId: barber.currentUser.staffId || barber.currentUser.id || '',
        displayName: barber.currentUser.name || '',
        role: barber.currentUser.role || 'SuperAdmin'
      };

      // Set impersonation state
      setImpersonation({
        isActive: true,
        mode: data.mode,
        sessionId: data.sessionId,
        originalAdmin,
        impersonatedUser: {
          userId: data.impersonatedUser.userId,
          staffId: data.impersonatedUser.staffId,
          displayName: data.impersonatedUser.displayName || data.impersonatedUser.name,
          businessId: data.impersonatedUser.businessId,
          businessName: data.impersonatedUser.businessName,
          storeId: data.impersonatedUser.storeId,
          storeName: data.impersonatedUser.storeName,
          role: data.impersonatedUser.role,
          roles: data.impersonatedUser.roles
        }
      });

      // Save to local storage for persistence
      AuthPersistence.saveImpersonation({
        isActive: true,
        mode: data.mode,
        sessionId: data.sessionId,
        originalSuperAdmin: originalAdmin,
        impersonatedUser: {
          userId: data.impersonatedUser.userId,
          staffId: data.impersonatedUser.staffId,
          displayName: data.impersonatedUser.displayName || data.impersonatedUser.name,
          businessId: data.impersonatedUser.businessId,
          businessName: data.impersonatedUser.businessName,
          storeId: data.impersonatedUser.storeId,
          storeName: data.impersonatedUser.storeName,
          role: data.impersonatedUser.role,
          roles: data.impersonatedUser.roles
        }
      });

      // Update the barber state to impersonated user
      setBarber(prev => ({
        ...prev,
        currentUser: {
          ...data.impersonatedUser,
          id: data.impersonatedUser.staffId,
          name: data.impersonatedUser.displayName || data.impersonatedUser.name
        }
      }));

      // Set view mode to dashboard for the impersonated user
      setViewMode('dashboard');

      toast.success(
        mode === 'view_only' ? 'Viewing User' : 'Acting as User',
        `Now ${mode === 'view_only' ? 'viewing' : 'acting'} as ${data.impersonatedUser.displayName || data.impersonatedUser.name}`
      );
    } catch (error) {
      console.error('Impersonation error:', error);
      toast.error('Error', 'Failed to start impersonation session');
    }
  };

  const handleExitImpersonation = async () => {
    if (!impersonation.isActive || !impersonation.originalAdmin) return;

    try {
      // End impersonation session on the server
      await fetch('/api/superadmin/impersonate/end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: impersonation.sessionId,
          reason: 'manual'
        })
      });

      // Restore original SuperAdmin user
      const originalAdmin = impersonation.originalAdmin;

      setBarber(prev => ({
        ...prev,
        currentUser: {
          id: originalAdmin.staffId,
          staffId: originalAdmin.staffId,
          name: originalAdmin.displayName,
          role: originalAdmin.role,
          roles: ['SuperAdmin'],
          businessId: '', // SuperAdmin doesn't have a specific business
          storeId: ''
        }
      }));

      // Clear impersonation state
      setImpersonation({
        isActive: false,
        mode: null,
        sessionId: null,
        originalAdmin: null,
        impersonatedUser: null
      });

      AuthPersistence.clearImpersonation();

      // Return to SuperAdmin dashboard
      setViewMode('superadmin');

      toast.success('Impersonation Ended', 'You are now back as Super Admin');
    } catch (error) {
      console.error('Error ending impersonation:', error);
      toast.error('Error', 'Failed to end impersonation session');
    }
  };

  // Restore impersonation state on app load
  useEffect(() => {
    const restoreImpersonation = () => {
      const stored = AuthPersistence.restoreImpersonation();
      if (stored && stored.isActive) {
        setImpersonation({
          isActive: true,
          mode: stored.mode,
          sessionId: stored.sessionId,
          originalAdmin: stored.originalSuperAdmin,
          impersonatedUser: stored.impersonatedUser
        });

        // Update barber state to impersonated user
        setBarber(prev => ({
          ...prev,
          currentUser: {
            ...stored.impersonatedUser,
            id: stored.impersonatedUser.staffId,
            name: stored.impersonatedUser.displayName
          }
        }));
      }
    };

    restoreImpersonation();
  }, []);

  const switchRole = (newRole: string) => {
    if (!barber.currentUser) return;
    setBarber(prev => ({
      ...prev,
      currentUser: { ...prev.currentUser!, role: newRole }
    }));
    setIsProfileMenuOpen(false);
    setViewMode('dashboard');
  };

  // --- Clock In/Out Logic ---
  const handleClockIn = async () => {
    if (barber.lastShiftCompletionTime && isSameDay(barber.lastShiftCompletionTime, Date.now())) {
      toast.warning('Shift Complete', 'You have already completed a shift today. See you tomorrow!');
      return;
    }

    const employeeStoreId = barber.currentUser?.storeId;
    if (!employeeStoreId) {
      performClockIn();
      return;
    }

    // Fetch fresh store status before checking
    let isStoreOpen = storeOpenStatus[employeeStoreId];
    try {
      const res = await fetch('/api/store-operations/status');
      if (res.ok) {
        const data = await res.json();
        const storeData = data.find((s: any) => s.storeId === employeeStoreId);
        isStoreOpen = storeData?.isOpen === true;
        // Update local state
        setStoreOpenStatus(prev => ({ ...prev, [employeeStoreId]: isStoreOpen }));
      }
    } catch (error) {
      console.error('Failed to fetch store status:', error);
    }

    // Check for stale store session (unclosed from previous day)
    try {
      const preCheckRes = await fetch(`/api/clock/pre-check?storeId=${employeeStoreId}`);
      if (preCheckRes.ok) {
        const preCheck = await preCheckRes.json();
        if (preCheck.hasStaleSession) {
          setShowStaleOnClockIn({
            storeId: employeeStoreId,
            staleDate: preCheck.staleDate,
            carryForwardCash: preCheck.carryForwardCash,
            message: preCheck.message,
          });
          return;
        }
      }
    } catch (e) { /* continue with normal flow */ }

    // Check if store is open
    if (!isStoreOpen) {
      // Check if employee can open the store (first-to-arrive logic)
      const canOpen = barber.currentUser?.canOpenStore ||
        barber.currentUser?.role === 'Owner' ||
        barber.currentUser?.role === 'Manager' ||
        barber.currentUser?.roles?.includes('Owner') ||
        barber.currentUser?.roles?.includes('Manager');

      if (canOpen) {
        // Show first arrival modal for employees who can open stores
        setShowFirstArrivalModal(true);
      } else {
        // Show regular store closed modal for others
        setShowStoreClosedModal(true);
      }
      return;
    }

    performClockIn();
  };

  const performClockIn = async () => {
    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;
    const storeId = barber.currentUser?.storeId;

    if (!staffId || !storeId) {
      toast.error('Error', 'Missing staff or store information');
      return;
    }

    // Check if geofence is required for clock-in
    let latitude: number | undefined;
    let longitude: number | undefined;
    let accuracy: number | undefined;

    try {
      const settingsRes = await fetch('/api/settings/notifications');
      if (settingsRes.ok) {
        const settingsData = await settingsRes.json();
        const isGeofenceRequired = settingsData.data?.geofenceRequiredForClockIn ?? true;

        if (isGeofenceRequired) {
          // Get user's location
          if (!('geolocation' in navigator)) {
            toast.error('Location Required', 'Location services are not available on this device');
            return;
          }

          try {
            const position = await new Promise<GeolocationPosition>((resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
              });
            });

            latitude = position.coords.latitude;
            longitude = position.coords.longitude;
            accuracy = position.coords.accuracy;

            // Check if within geofence
            const geofenceRes = await fetch('/api/location/geofence-check', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ storeId, latitude, longitude })
            });

            if (geofenceRes.ok) {
              const geofenceData = await geofenceRes.json();
              if (!geofenceData.data?.isWithinGeofence) {
                const distance = Math.round(geofenceData.data?.distanceFromStoreMeters || 0);
                toast.error('Location Required', `You are ${distance}m away from the store. Please be at the store location to clock in.`);
                return;
              }
            }
          } catch (geoError: any) {
            if (geoError.code === 1) {
              toast.error('Location Required', 'Location permission denied. Please enable location access to clock in.');
            } else if (geoError.code === 2) {
              toast.error('Location Unavailable', 'Could not determine your location. Please try again.');
            } else if (geoError.code === 3) {
              toast.error('Location Timeout', 'Location request timed out. Please try again.');
            } else {
              toast.error('Location Error', 'Failed to verify your location. Please try again.');
            }
            return;
          }
        }
      }
    } catch (error) {
      console.error('Failed to check geofence settings:', error);
      // Continue without geofence check if settings fetch fails
    }

    try {
      const response = await fetch('/api/clock/in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId, storeId, method: 'app', latitude, longitude, accuracy })
      });

      if (!response.ok) {
        const error = await response.json();
        toast.error('Clock In Failed', error.message || 'Failed to clock in');
        return;
      }

      const result = await response.json();
      const clockData = result.data;

      // Clear any stale active session from previous shift (server already cleared it on clock-in)
      SessionPersistence.clearLocalStorage();

      setBarber(prev => ({
        ...prev,
        status: BarberStatus.CLOCKED_IN,
        shiftStartTime: clockData.clockInTime,
        lastClockIn: clockData.clockInTime,
        activeClockId: clockData.clockId,
        activeSession: undefined,
      }));
      setSelectedClient(null);

      toast.success('Clocked In', 'Your shift has started');
    } catch (error) {
      console.error('Clock in error:', error);
      toast.error('Error', 'Failed to clock in. Please try again.');
    }
  };

  const handleFirstArrivalStoreOpen = async (openingCash: number, notes: string): Promise<boolean> => {
    const employeeStoreId = barber.currentUser?.storeId;
    if (!employeeStoreId) return false;

    try {
      const res = await fetch('/api/store-operations/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: employeeStoreId,
          openedBy: barber.currentUser?.id,
          openedByName: barber.currentUser?.name,
          openingCash,
          notes
        })
      });

      if (res.ok) {
        // Update local store status
        setStoreOpenStatus(prev => ({ ...prev, [employeeStoreId]: true }));
        setShowFirstArrivalModal(false);
        toast.success('Store Opened', `${getEmployeeStoreName()} is now open for business!`);
        return true;
      } else {
        const error = await res.json();
        toast.error('Failed', error.message || 'Failed to open store');
        return false;
      }
    } catch (error) {
      console.error('Failed to open store:', error);
      toast.error('Failed', 'Failed to open store. Please try again.');
      return false;
    }
  };

  const handleClockInAfterStoreOpen = () => {
    setShowFirstArrivalModal(false);
    performClockIn();
  };

  const getEmployeeStoreName = (): string => {
    const employeeStoreId = barber.currentUser?.storeId;
    if (!employeeStoreId) return 'Store';
    if (!Array.isArray(barber.stores)) return 'Store';
    const store = barber.stores.find(s => s.storeId === employeeStoreId || s.id === employeeStoreId);
    return store?.name || 'Store';
  };

  const getEmployeeStore = (): Store | undefined => {
    const employeeStoreId = barber.currentUser?.storeId;
    if (!employeeStoreId) return undefined;
    return barber.stores.find(s => s.storeId === employeeStoreId || s.id === employeeStoreId);
  };

  const [showStoreCloseOnClockOut, setShowStoreCloseOnClockOut] = useState(false);
  const [clockOutClosingCash, setClockOutClosingCash] = useState('');
  const [clockOutClosingResponsibility, setClockOutClosingResponsibility] = useState(false);
  const [showStaleOnClockIn, setShowStaleOnClockIn] = useState<any>(null);

  const handleClockOut = () => {
    setShowClockOutModal(true);
  };

  const confirmClockOut = async () => {
    setShowClockOutModal(false);

    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;

    if (!staffId) {
      toast.error('Error', 'Missing staff information');
      return;
    }

    // Capture shift data before clearing state for summary modal
    const shiftStartTime = barber.shiftStartTime;
    const totalBreakTime = barber.totalBreakTime;
    const clockId = barber.activeClockId;
    
    // Calculate today's sessions and revenue for summary
    const myId = barber.currentUser?.staffId || barber.currentUser?.id;
    const todayHistory = barber.history.filter(s => s.endTime && isSameDay(s.endTime, Date.now()) && s.employeeId === myId);
    const todayRevenue = todayHistory.reduce((acc, s) => acc + s.totalAmount + (s.tipAmount || 0), 0);
    const todaySessions = todayHistory.length;

    try {
      // Calculate break hours in decimal
      const breakHoursDecimal = barber.totalBreakTime / (1000 * 60 * 60);

      const response = await fetch('/api/clock/out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId,
          clockId: barber.activeClockId,
          method: 'app',
          breakHours: breakHoursDecimal
        })
      });

      if (!response.ok) {
        const error = await response.json();
        toast.error('Clock Out Failed', error.message || 'Failed to clock out');
        return;
      }

      const clockOutData = await response.json();

      // Check if this was the last employee — prompt to close store
      if (clockOutData.data?.isLastEmployee) {
        setShowStoreCloseOnClockOut(true);
        setClockOutClosingCash('');
        setClockOutClosingResponsibility(false);
      }

      // Also clear any active session (safety measure)
      if (barber.activeSession) {
        await SessionPersistence.deleteFromServer(staffId);
        SessionPersistence.clearLocalStorage();
      }

      const shiftEndTime = Date.now();

      // Store shift data for summary modal
      setLastShiftData({
        shiftStartTime,
        shiftEndTime,
        totalBreakTime,
        totalRevenue: todayRevenue,
        totalSessions: todaySessions,
        clockId
      });

      setBarber(prev => ({
        ...prev,
        status: BarberStatus.IDLE,
        lastShiftCompletionTime: shiftEndTime,
        shiftStartTime: undefined,
        totalBreakTime: 0,
        breakStartTime: undefined,
        lastClockIn: undefined,
        activeClockId: undefined,
        activeSession: undefined // Clear session on clock-out
      }));
      setSelectedClient(null);
      setViewMode('dashboard');

      // Show shift summary modal
      setShowShiftSummary(true);
    } catch (error) {
      console.error('Clock out error:', error);
      toast.error('Error', 'Failed to clock out. Please try again.');
    }
  };

  // Poll for session changes (role/store updates) every 60s when logged in
  useEffect(() => {
    if (!barber.isLoggedIn || !barber.currentUser) return;
    const staffId = barber.currentUser.staffId || barber.currentUser.id;
    const version = barber.sessionVersion ?? (barber.currentUser as any).sessionVersion ?? 0;

    const checkSession = async () => {
      if (document.hidden) return; // Skip if tab is not visible
      try {
        const res = await fetch(`/api/auth/session-check?staffId=${staffId}&version=${version}`);
        if (!res.ok) return;
        const json = await res.json();
        const data = json.data || json;
        if (!data.changed) return;

        // Session changed — update currentUser
        const newRole = data.role || barber.currentUser?.role;
        const newStoreId = data.storeId || barber.currentUser?.storeId;
        const newStoreName = data.storeName || barber.currentUser?.storeName;

        setBarber(prev => ({
          ...prev,
          sessionVersion: data.sessionVersion,
          currentUser: prev.currentUser ? {
            ...prev.currentUser,
            role: newRole,
            roles: data.roles || prev.currentUser.roles,
            storeId: newStoreId,
            storeName: newStoreName,
            canOpenStore: data.canOpenStore ?? prev.currentUser.canOpenStore,
            canCloseStore: data.canCloseStore ?? prev.currentUser.canCloseStore,
            sessionVersion: data.sessionVersion
          } : prev.currentUser
        }));

        // Notify the user
        if (newRole !== barber.currentUser?.role) {
          toast.info('Role Updated', `Your role has been changed to ${newRole}`);
        }
        if (newStoreId !== barber.currentUser?.storeId) {
          toast.info('Store Updated', `You have been assigned to ${newStoreName || 'a new store'}`);
        }
      } catch {}
    };

    const interval = setInterval(checkSession, 60000);
    return () => clearInterval(interval);
  }, [barber.isLoggedIn, barber.currentUser?.staffId, barber.sessionVersion, barber.currentUser?.role, barber.currentUser?.storeId]);

  const handleToggleBreak = async (breakReason?: string) => {
    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;

    if (barber.status === BarberStatus.ON_BREAK) {
      // Ending break - calculate total break time and save to DB
      const breakDuration = barber.breakStartTime ? Date.now() - barber.breakStartTime : 0;
      const newTotalBreakTime = barber.totalBreakTime + breakDuration;
      const breakHoursDecimal = newTotalBreakTime / (1000 * 60 * 60);

      try {
        await fetch('/api/clock/break/end', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            staffId,
            clockId: barber.activeClockId,
            breakHours: breakHoursDecimal
          })
        });
      } catch (error) {
        console.error('Error ending break:', error);
      }

      setBarber(prev => ({
        ...prev,
        status: BarberStatus.CLOCKED_IN,
        totalBreakTime: newTotalBreakTime,
        breakStartTime: undefined,
        breakReason: undefined
      }));
    } else {
      // Starting break - save break start time and reason to DB
      const breakStartTime = Date.now();

      try {
        await fetch('/api/clock/break/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            staffId,
            clockId: barber.activeClockId,
            breakReason
          })
        });
      } catch (error) {
        console.error('Error starting break:', error);
      }

      setBarber(prev => ({
        ...prev,
        status: BarberStatus.ON_BREAK,
        breakStartTime,
        breakReason
      }));
    }
  };

  // --- Session Logic ---
  const handleStartSession = async (client: Client, type: SessionType) => {
    // Prevent starting while a park operation is in-flight (Mobile Safari double-tap race condition)
    if (parkingInProgressRef.current) {
      toast.warning('Please Wait', 'Session is being parked. Please wait a moment.');
      return;
    }

    // Prevent starting a session while on break
    if (barber.status === BarberStatus.ON_BREAK) {
      toast.warning(t('session:break.cannotStart', 'On Break'), t('session:break.resumeFirst', 'Please resume from break before attending a customer.'));
      return;
    }

    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;
    const storeId = barber.currentUser?.storeId;

    console.log('=== STARTING SESSION ===');
    console.log('staffId:', staffId);
    console.log('storeId:', storeId);
    console.log('client:', client);
    console.log('currentUser:', barber.currentUser);

    if (!staffId || !storeId) {
      console.error('Cannot start session: missing staffId or storeId', { staffId, storeId });
      toast.error('Error', 'Unable to start session. Please log out and log back in.');
      return;
    }

    setSelectedClient(client);
    const initialSession: ActiveSession = {
      id: `session_${Date.now()}`,
      clientId: client.id,
      client: client,
      services: [],
      startTime: Date.now(),
      totalAmount: 0,
      type: type,
      storeId: storeId,
      employeeId: staffId,
      employeeName: barber.currentUser?.name
    };
    setBarber(prev => ({
      ...prev,
      activeSession: initialSession
    }));

    // Save to localStorage first (failsafe), then sync to server
    SessionPersistence.saveToLocalStorage(initialSession, staffId, storeId, 'pending');

    // Try to sync to server
    const syncResult = await SessionPersistence.syncToServer(initialSession, staffId, storeId);
    if (!syncResult.success) {
      if (SessionPersistence.isOnline()) {
        toast.warning('Session Warning', 'Session saved locally but server sync failed. Will retry automatically.');
      } else {
        toast.info('Offline Mode', 'Session saved locally. Will sync when network is available.');
      }
    } else {
      // Update local session ID with server-generated UUID
      if (syncResult.sessionId && syncResult.sessionId !== initialSession.id) {
        setBarber(prev => prev.activeSession?.id === initialSession.id
          ? { ...prev, activeSession: { ...prev.activeSession!, id: syncResult.sessionId! } }
          : prev
        );
        console.log('Session persisted with server ID:', syncResult.sessionId);
      } else {
        console.log('Session persisted successfully');
      }
    }
  };

  // Logic for Online Portal Check-ins
  const handleOnlineCheckIn = (session: ActiveSession) => {
     setBarber(prev => ({
         ...prev,
         incomingSessions: [...prev.incomingSessions, session]
     }));
  };

  // Logic for Staff accepting an online check-in
  const handleAcceptOnlineSession = (session: ActiveSession) => {
      if (barber.activeSession) {
          toast.warning('Session Active', 'Please finish your current active session first.');
          return;
      }
      
      // Remove from incoming, set as active, assign current employee
      const updatedSession = {
          ...session,
          employeeId: barber.currentUser?.id,
          employeeName: barber.currentUser?.name,
          startTime: Date.now() // Reset start time to when they actually get seated
      };

      setBarber(prev => ({
          ...prev,
          incomingSessions: prev.incomingSessions.filter(s => s.id !== session.id),
          activeSession: updatedSession
      }));
      setSelectedClient(updatedSession.client || null);
  };

  // Logic for starting service from a confirmed appointment
  const handleStartAppointment = async (appointment: any) => {
      if (barber.activeSession) {
          toast.warning('Session Active', 'Please finish your current active session first.');
          return;
      }

      if (barber.status === BarberStatus.IDLE) {
          toast.warning('Not Clocked In', 'Please clock in first before starting a service.');
          return;
      }

      // Update appointment status to in_progress and assign current staff
      const currentStaffId = barber.currentUser?.staffId || barber.currentUser?.id;
      try {
        const res = await fetch(`/api/appointments/${appointment.appointmentId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            status: 'in_progress', 
            businessId: barber.currentUser?.businessId,
            assignedStaffId: currentStaffId
          })
        });

        if (!res.ok) {
          toast.error('Failed', 'Failed to start appointment. Please try again.');
          return;
        }
      } catch (error) {
        console.error('Failed to update appointment status:', error);
        toast.error('Failed', 'Failed to start appointment. Please try again.');
        return;
      }

      // Create client from appointment data
      const client: Client = {
        id: `apt_${appointment.appointmentId}`,
        name: appointment.customerName,
        phone: appointment.customerPhone,
        email: appointment.customerEmail || '',
        category: ClientCategory.ADULT,
        gender: ClientGender.MALE
      };

      // Create active session
      const newSession: ActiveSession = {
        id: `sess_apt_${appointment.appointmentId}`,
        clientId: client.id,
        client,
        services: [],
        startTime: Date.now(),
        totalAmount: appointment.estimatedAmount || 0,
        type: SessionType.ONLINE_BOOKING,
        storeId: barber.currentUser?.storeId || '',
        employeeId: barber.currentUser?.id,
        employeeName: barber.currentUser?.name
      };

      // Remove from myAppointments and set as active
      setMyAppointments(prev => prev.filter(a => a.appointmentId !== appointment.appointmentId));
      setBarber(prev => ({ ...prev, activeSession: newSession }));
      setSelectedClient(client);
  };

  // Mark appointment as no-show
  const handleNoShowAppointment = async (appointment: any) => {
    try {
      const res = await fetch(`/api/appointments/${appointment.appointmentId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'no_show',
          businessId: barber.currentUser?.businessId
        })
      });

      if (!res.ok) {
        throw new Error('Failed to mark as no-show');
      }

      // Remove from myAppointments
      setMyAppointments(prev => prev.filter(a => a.appointmentId !== appointment.appointmentId));
      toast.success('Marked as No-Show', `${appointment.customerName} marked as no-show`);
    } catch (error) {
      console.error('Error marking no-show:', error);
      toast.error('Failed', 'Could not mark appointment as no-show');
    }
  };

  // Mark checked-in customer as left without service
  const handleLeftWithoutService = async (appointment: any) => {
    if (!appointment?.appointmentId) {
      console.error('No appointment ID provided', appointment);
      toast.error('Error', 'Invalid appointment data');
      setConfirmLeftWithoutService(null);
      return;
    }

    const businessId = barber.currentUser?.businessId;
    if (!businessId) {
      console.error('No business ID available');
      toast.error('Error', 'Session error - please refresh');
      setConfirmLeftWithoutService(null);
      return;
    }

    try {
      const cancelledBy = barber.currentUser?.staffId || barber.currentUser?.id;
      const res = await fetch(`/api/appointments/${appointment.appointmentId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'cancelled',
          businessId,
          cancellationReason: 'left_without_service',
          cancelledBy
        })
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.error('API error:', res.status, errorData);
        throw new Error(errorData.error || 'Failed to update status');
      }

      // Remove from checked-in list
      setStoreCheckedInAppointments(prev => prev.filter(a => a.appointmentId !== appointment.appointmentId));
      setMyAppointments(prev => prev.filter(a => a.appointmentId !== appointment.appointmentId));
      setConfirmLeftWithoutService(null);
      toast.success('Removed', `${appointment.customerName} marked as left without service`);
    } catch (error: any) {
      console.error('Error marking left without service:', error);
      toast.error('Failed', error.message || 'Could not update customer status');
      setConfirmLeftWithoutService(null);
    }
  };

  const handleUpdateSession = async (session: ActiveSession) => {
    setBarber(prev => ({ ...prev, activeSession: session }));

    // Update selectedClient if session's client was updated (e.g., guest info collected)
    if (session.client) {
      setSelectedClient(session.client);
    }

    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;
    const storeId = session.storeId || barber.currentUser?.storeId;

    if (!staffId || !storeId) {
      console.error('Cannot update session: missing staffId or storeId');
      return;
    }

    // Save to localStorage first (failsafe), then sync to server
    SessionPersistence.saveToLocalStorage(session, staffId, storeId, 'pending');

    // Try to sync to server (don't block on this)
    SessionPersistence.syncToServer(session, staffId, storeId).catch(error => {
      console.error('Failed to sync session update:', error);
    });
  };

  const handleCancelSession = async () => {
    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;

    // Clear the active session without saving to history
    setBarber(prev => ({ ...prev, activeSession: undefined }));
    setSelectedClient(null);

    // Clear from localStorage
    SessionPersistence.clearLocalStorage();

    // Also delete from server/database
    if (staffId) {
      try {
        await SessionPersistence.deleteFromServer(staffId);
        console.log('Session cancelled and deleted from server');
      } catch (error) {
        console.error('Failed to delete session from server:', error);
      }
    }
  };

  const handleParkSession = async () => {
    if (!barber.activeSession) return;
    if (parkingInProgressRef.current) return; // Prevent double-tap on Mobile Safari
    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;
    if (!staffId) return;

    parkingInProgressRef.current = true;
    const sessionTopark = { ...barber.activeSession, status: 'parked' as const };

    // Optimistic UI update
    setBarber(prev => ({
      ...prev,
      activeSession: undefined,
      parkedSessions: [...prev.parkedSessions, sessionTopark]
    }));
    setSelectedClient(null);
    SessionPersistence.clearLocalStorage();

    // Sync to server
    const result = await SessionPersistence.parkSessionOnServer(barber.activeSession.id, staffId);
    if (!result.success) {
      toast.error('Park Failed', result.error || 'Failed to park session');
      // Revert
      setBarber(prev => ({
        ...prev,
        activeSession: sessionTopark,
        parkedSessions: prev.parkedSessions.filter(s => s.id !== sessionTopark.id)
      }));
    } else {
      toast.success('Session Parked', `${sessionTopark.client?.name || 'Walk-in'} is parked. Timer keeps running.`);
    }
    parkingInProgressRef.current = false;
  };

  const handleResumeSession = async (sessionId: string) => {
    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;
    if (!staffId) return;

    const sessionToResume = barber.parkedSessions.find(s => s.id === sessionId);
    if (!sessionToResume) return;

    const currentActive = barber.activeSession;

    // Optimistic UI update: swap
    setBarber(prev => ({
      ...prev,
      activeSession: { ...sessionToResume, status: 'active' },
      parkedSessions: [
        ...prev.parkedSessions.filter(s => s.id !== sessionId),
        ...(currentActive ? [{ ...currentActive, status: 'parked' as const }] : [])
      ]
    }));
    setSelectedClient(sessionToResume.client || null);

    // Sync to server
    const result = await SessionPersistence.resumeSessionOnServer(sessionId, staffId);
    if (!result.success) {
      toast.error('Resume Failed', result.error || 'Failed to resume session');
      // Revert
      setBarber(prev => ({
        ...prev,
        activeSession: currentActive,
        parkedSessions: prev.parkedSessions.filter(s => s.id !== sessionId).concat(sessionToResume)
      }));
      setSelectedClient(currentActive?.client || null);
    } else {
      toast.success('Session Resumed', `Now serving ${sessionToResume.client?.name || 'Walk-in'}`);
    }
  };

  const handleCompleteSession = async (method: PaymentMethod, sendReview: boolean, updatedClient?: Client, gstSkipped?: boolean, discountData?: { discountPercentage: number; discountAmount: number; discountReason: string }) => {
    if (!barber.activeSession) return;
    const endTime = Date.now();
    // Use passed client (for guest info updates), then session client, then selectedClient
    const client = updatedClient || barber.activeSession.client || selectedClient;
    const completedSession: ActiveSession = {
      ...barber.activeSession,
      endTime,
      client
    };

    try {
      const response = await fetch('/api/service-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: client?.id || '',
          clientName: client?.name || 'Walk-in',
          clientPhone: client?.phone || '',
          clientEmail: client?.email || '',
          services: completedSession.services,
          startTime: completedSession.startTime,
          endTime,
          totalAmount: discountData?.discountAmount ? (completedSession.totalAmount || 0) - discountData.discountAmount : (completedSession.totalAmount || 0),
          tipAmount: completedSession.tipAmount || 0,
          paymentMethod: completedSession.splitPayments
            ? (Object.entries(completedSession.splitPayments).filter(([_, v]) => (v as number) > 0).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] || method)
            : (completedSession.paymentMethod || method),
          sessionType: completedSession.type || 'walk-in',
          storeId: barber.currentUser?.storeId || '',
          employeeId: barber.currentUser?.id || '',
          employeeName: barber.currentUser?.name || '',
          splitPayments: completedSession.splitPayments || null,
          businessId: barber.currentUser?.businessId,
          appointmentId: completedSession.appointmentId, // Link to appointment
          gstSkipped: gstSkipped || false,
          discountPercentage: discountData?.discountPercentage || 0,
          discountAmount: discountData?.discountAmount || 0,
          discountReason: discountData?.discountReason || null,
          discountAppliedBy: barber.currentUser?.staffId || barber.currentUser?.id || null,
        })
      });
      
      // Handle duplicate detection (409 Conflict)
      if (response.status === 409) {
        const dupData = await response.json().catch(() => null);
        if (dupData?.error === 'duplicate_detected') {
          const userConfirmed = window.confirm(
            `⚠️ Possible Duplicate Bill\n\n${dupData.message}\n\nClick OK to save anyway, or Cancel to discard.`
          );
          if (!userConfirmed) {
            // User chose to discard - clear the session without saving
            setBarber(prev => ({
              ...prev,
              activeSession: null,
              completedSessions: [...prev.completedSessions, completedSession]
            }));
            setSelectedClient(null);
            return;
          }
          // User confirmed it's not a duplicate - re-send with confirmDuplicate flag
          const retryResponse = await fetch('/api/service-history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              clientId: client?.id || '',
              clientName: client?.name || 'Walk-in',
              clientPhone: client?.phone || '',
              clientEmail: client?.email || '',
              services: completedSession.services,
              startTime: completedSession.startTime,
              endTime,
              totalAmount: discountData?.discountAmount ? (completedSession.totalAmount || 0) - discountData.discountAmount : (completedSession.totalAmount || 0),
              tipAmount: completedSession.tipAmount || 0,
              paymentMethod: completedSession.splitPayments
                ? (Object.entries(completedSession.splitPayments).filter(([_, v]) => (v as number) > 0).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] || method)
                : (completedSession.paymentMethod || method),
              sessionType: completedSession.type || 'walk-in',
              storeId: barber.currentUser?.storeId || '',
              employeeId: barber.currentUser?.id || '',
              employeeName: barber.currentUser?.name || '',
              splitPayments: completedSession.splitPayments || null,
              businessId: barber.currentUser?.businessId,
              appointmentId: completedSession.appointmentId,
              gstSkipped: gstSkipped || false,
              discountPercentage: discountData?.discountPercentage || 0,
              discountAmount: discountData?.discountAmount || 0,
              discountReason: discountData?.discountReason || null,
              discountAppliedBy: barber.currentUser?.staffId || barber.currentUser?.id || null,
              confirmDuplicate: true,
            })
          });
          if (!retryResponse.ok) {
            const errText = await retryResponse.text().catch(() => 'Unknown error');
            console.error('Failed to save session after duplicate confirmation:', errText);
            alert('Failed to save session. Please check your connection and try again.');
            return;
          }
          // Use retry response for the rest of the flow
          const savedSession = await retryResponse.json();
          // Continue with the same post-save logic below by reassigning
          (response as any)._confirmedData = savedSession;
        }
      } else if (!response.ok) {
        const errData = await response.json().catch(() => null);
        const errText = errData?.error || 'Failed to save session. Please check your connection and try again.';
        console.error('Failed to save session to database:', errText);
        toast.error('Session Failed', errText);
        return;
      }

      // Save receipt to database on session completion
      let serverSessionId = completedSession.id;
      if (response.ok || (response as any)._confirmedData) {
        try {
          const savedSession = (response as any)._confirmedData || await response.json();
          const sessionId = savedSession.id || completedSession.id;
          serverSessionId = sessionId;
          // Build services array with name, price, start/end times for receipt
          const receiptServices = (completedSession.services || []).map(svc => ({
            name: svc.name,
            price: svc.price,
            startedAt: svc.startedAt || null,
            completedAt: svc.completedAt || null,
          }));

          fetch('/api/receipts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              appointmentId: sessionId,
              storeId: barber.currentUser?.storeId || '',
              customerName: client?.name || 'Walk-in',
              customerPhone: client?.phone || '',
              staffId: barber.currentUser?.staffId || barber.currentUser?.id,
              staffName: barber.currentUser?.name || '',
              receiptNumber: `RCP-${Date.now()}`,
              amount: discountData?.discountAmount
                ? (completedSession.totalAmount || 0) - discountData.discountAmount
                : (completedSession.totalAmount || 0),
              paymentMethod: completedSession.splitPayments
                ? 'SPLIT'
                : (completedSession.paymentMethod || method || 'CASH'),
              rewardsPoints: 0,
              services: receiptServices,
              gstSkipped: gstSkipped || false,
              discountPercentage: discountData?.discountPercentage || 0,
              discountAmount: discountData?.discountAmount || 0,
              discountReason: discountData?.discountReason || null,
            }),
          }).catch(err => console.error('Receipt save failed:', err));
        } catch (e) {
          console.error('Receipt save error:', e);
        }
      }

      // Auto-award loyalty points for non-guest clients
      if (client?.phone && !client?.isGuest && response.ok && barber.currentUser?.businessId) {
        fetch(`/api/loyalty/${encodeURIComponent(client.phone)}/earn`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessId: barber.currentUser.businessId,
            storeId: barber.currentUser.storeId || '',
            billAmount: completedSession.totalAmount || 0,
            referenceType: 'service',
            referenceId: completedSession.id,
            createdBy: barber.currentUser.staffId || barber.currentUser.id
          })
        }).catch(err => console.error('Loyalty earn failed:', err));
      }

      // Record product sales if session has products
      if (completedSession.products && completedSession.products.length > 0 && response.ok && barber.currentUser?.businessId) {
        fetch('/api/product-sales', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessId: barber.currentUser.businessId,
            storeId: barber.currentUser.storeId || '',
            items: completedSession.products.map(p => ({
              productId: p.productId,
              productName: p.name,
              quantity: p.quantity,
              unitPrice: p.sellingPrice,
            })),
            customerName: client?.name || 'Walk-in',
            customerPhone: client?.phone || '',
            paymentMethod: completedSession.paymentMethod || method || 'CASH',
            linkedSessionId: serverSessionId,
            soldBy: barber.currentUser.staffId || barber.currentUser.id,
          })
        }).catch(err => console.error('Product sale recording failed:', err));
      }

      // Delete active session from server and clear localStorage
      // Use session ID so parked sessions are not affected
      const sessionIdToDelete = barber.activeSession.id;
      if (sessionIdToDelete) {
        await SessionPersistence.deleteFromServer(sessionIdToDelete);
      }
      SessionPersistence.clearLocalStorage();

      setBarber(prev => ({
        ...prev,
        activeSession: undefined,
        history: [...prev.history, completedSession]
      }));
      setSelectedClient(null);
      setShowCompletionMessage(true);
      setTimeout(() => setShowCompletionMessage(false), 3000);
    } catch (error) {
      console.error('Error saving session:', error);
      alert('Failed to save session due to a network error. Please check your connection and try again. Your session data is preserved.');
    }
  };

  // --- Store & Staff Logic ---
  const handleAddStore = async (newStoreData: Omit<Store, 'id'>) => {
      try {
        const response = await fetch('/api/stores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...newStoreData,
            businessId: barber.currentUser?.businessId
          }),
        });
        if (response.ok) {
          const savedStore = await response.json();
          setBarber(prev => ({ ...prev, stores: [...prev.stores, savedStore] }));
        } else {
          console.error('Failed to save store to API');
        }
      } catch (error) {
        console.error('Failed to save store to API:', error);
      }
  };

  const handleUpdateStore = async (updatedStore: Store) => {
      try {
        const response = await fetch(`/api/stores/${updatedStore.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedStore),
        });
        if (response.ok) {
          const result = await response.json();
          const serverData = result.data || result;
          // Merge server response with the full store object to preserve fields
          // not returned by the update endpoint (operatingHours, managers, etc.)
          setBarber(prev => ({
            ...prev,
            stores: prev.stores.map(s =>
              s.id === updatedStore.id ? { ...s, ...updatedStore, ...serverData, id: updatedStore.id } : s
            )
          }));
        } else {
          console.error('Failed to update store in API');
        }
      } catch (error) {
        console.error('Failed to update store in API:', error);
      }
  };

  const handleAddStaff = async (newEmployee: Employee) => {
    try {
      const response = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeCode: newEmployee.employeeCode,
          firstName: newEmployee.firstName,
          lastName: newEmployee.lastName,
          displayName: newEmployee.displayName || newEmployee.name,
          email: newEmployee.email,
          phone: newEmployee.phone,
          designation: newEmployee.designation || newEmployee.role,
          department: newEmployee.department,
          employmentType: newEmployee.employmentType,
          hireDate: newEmployee.hireDate,
          confirmationDate: newEmployee.confirmationDate,
          probationEndDate: newEmployee.probationEndDate,
          terminationDate: newEmployee.terminationDate,
          terminationReason: newEmployee.terminationReason,
          reportsTo: newEmployee.reportsTo,
          defaultShiftStart: newEmployee.defaultShiftStart,
          defaultShiftEnd: newEmployee.defaultShiftEnd,
          weeklyOffDays: newEmployee.weeklyOffDays,
          specializations: newEmployee.specializations,
          skillLevel: newEmployee.skillLevel,
          certifications: newEmployee.certifications,
          payType: newEmployee.payType,
          baseSalary: newEmployee.baseSalary,
          hourlyRate: newEmployee.hourlyRate,
          dailyRate: newEmployee.dailyRate,
          commissionEnabled: newEmployee.commissionEnabled,
          commissionPercentage: newEmployee.commissionPercentage,
          commissionType: newEmployee.commissionType,
          tipEligible: newEmployee.tipEligible,
          tipPoolParticipant: newEmployee.tipPoolParticipant,
          bankName: newEmployee.bankName,
          bankAccountNumber: newEmployee.bankAccountNumber,
          bankIfscCode: newEmployee.bankIfscCode,
          bankAccountHolderName: newEmployee.bankAccountHolderName,
          resumeUrl: newEmployee.resumeUrl,
          idProofUrl: newEmployee.idProofUrl,
          addressProofUrl: newEmployee.addressProofUrl,
          photoUrl: newEmployee.photoUrl,
          password: (newEmployee as any).password,
          status: newEmployee.status,
          canOpenStore: newEmployee.canOpenStore,
          canCloseStore: newEmployee.canCloseStore,
          primaryStoreId: newEmployee.storeId,
          businessId: barber.currentUser?.businessId
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        const staffWithId = { ...newEmployee, id: result.id, employeeCode: result.employeeCode };
        setBarber(prev => ({
          ...prev,
          staff: [...prev.staff, staffWithId]
        }));
        if (result.generatedPassword && result.email) {
          toast.success('Staff Added - Login Credentials', `${newEmployee.firstName} ${newEmployee.lastName} has been added.\n\nLogin Email: ${result.email}\nAuto-generated Password: ${result.generatedPassword}\n\nPlease share these credentials with the staff member.`);
        } else {
          toast.success('Staff Added', `${newEmployee.firstName} ${newEmployee.lastName} has been added successfully`);
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.error || 'Failed to add staff member';
        console.error('Failed to add staff:', errorMsg);
        toast.error('Failed to Add Staff', errorMsg);
      }
    } catch (error) {
      console.error('Error adding staff:', error);
      toast.error('Error', 'An unexpected error occurred while adding staff');
    }
  };

  const handleUpdateStaff = async (updatedEmployee: Employee) => {
    try {
      const response = await fetch(`/api/staff/${updatedEmployee.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: updatedEmployee.firstName,
          lastName: updatedEmployee.lastName,
          displayName: updatedEmployee.displayName || updatedEmployee.name,
          email: updatedEmployee.email,
          phone: updatedEmployee.phone,
          designation: updatedEmployee.designation || updatedEmployee.role,
          department: updatedEmployee.department,
          employmentType: updatedEmployee.employmentType,
          hireDate: updatedEmployee.hireDate,
          confirmationDate: updatedEmployee.confirmationDate,
          probationEndDate: updatedEmployee.probationEndDate,
          terminationDate: updatedEmployee.terminationDate,
          terminationReason: updatedEmployee.terminationReason,
          reportsTo: updatedEmployee.reportsTo,
          defaultShiftStart: updatedEmployee.defaultShiftStart,
          defaultShiftEnd: updatedEmployee.defaultShiftEnd,
          weeklyOffDays: updatedEmployee.weeklyOffDays,
          specializations: updatedEmployee.specializations,
          skillLevel: updatedEmployee.skillLevel,
          certifications: updatedEmployee.certifications,
          payType: updatedEmployee.payType,
          baseSalary: updatedEmployee.baseSalary,
          hourlyRate: updatedEmployee.hourlyRate,
          dailyRate: updatedEmployee.dailyRate,
          commissionEnabled: updatedEmployee.commissionEnabled,
          commissionPercentage: updatedEmployee.commissionPercentage,
          productCommissionPercentage: (updatedEmployee as any).productCommissionPercentage,
          commissionType: updatedEmployee.commissionType,
          commissionTarget: (updatedEmployee as any).commissionTarget,
          commissionRateAboveTarget: (updatedEmployee as any).commissionRateAboveTarget,
          commissionRateBelowTarget: (updatedEmployee as any).commissionRateBelowTarget,
          cashAdvanceLimit: updatedEmployee.cashAdvanceLimit,
          tipEligible: updatedEmployee.tipEligible,
          tipPoolParticipant: updatedEmployee.tipPoolParticipant,
          bankName: updatedEmployee.bankName,
          bankAccountNumber: updatedEmployee.bankAccountNumber,
          bankIfscCode: updatedEmployee.bankIfscCode,
          bankAccountHolderName: updatedEmployee.bankAccountHolderName,
          resumeUrl: updatedEmployee.resumeUrl,
          idProofUrl: updatedEmployee.idProofUrl,
          addressProofUrl: updatedEmployee.addressProofUrl,
          photoUrl: updatedEmployee.photoUrl,
          status: updatedEmployee.status,
          primaryStoreId: updatedEmployee.storeId,
          canOpenStore: updatedEmployee.canOpenStore,
          canCloseStore: updatedEmployee.canCloseStore,
          businessId: barber.currentUser?.businessId
        })
      });
      
      if (response.ok) {
        setBarber(prev => ({
          ...prev,
          staff: prev.staff.map(e => e.id === updatedEmployee.id ? updatedEmployee : e)
        }));
      } else {
        console.error('Failed to update staff');
      }
    } catch (error) {
      console.error('Error updating staff:', error);
    }
  };

  const handleUpdateStaffStore = async (employeeId: string, storeId: string | undefined) => {
     // Update local state immediately
     setBarber(prev => ({
         ...prev,
         staff: prev.staff.map(e => e.id === employeeId ? { ...e, storeId } : e)
     }));
     
     // Persist to database
     try {
       await fetch(`/api/staff/${employeeId}/store-assignment`, {
         method: 'PUT',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ storeId: storeId || null, businessId: barber.currentUser?.businessId })
       });
     } catch (error) {
       console.error('Failed to update staff store assignment:', error);
     }
  };

  // --- Cash Management Handlers ---
  const handleAddCashRequest = async (req: CashRequest) => {
      try {
        const response = await fetch('/api/cash-requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requesterId: req.requesterId,
            requesterName: req.requesterName,
            requesterRole: req.requesterRole,
            storeId: req.storeId,
            amount: req.amount,
            reason: req.reason,
            businessId: barber.currentUser?.businessId
          })
        });
        if (response.ok) {
          const savedReq = await response.json();
          setBarber(prev => ({
            ...prev,
            cashRequests: [...prev.cashRequests, savedReq]
          }));
        }
      } catch (error) {
        console.error('Error creating cash request:', error);
      }
  };

  const handleProcessCashRequest = async (reqId: string, status: 'APPROVED' | 'REJECTED') => {
      try {
        const response = await fetch(`/api/cash-requests/${reqId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status,
            processedBy: barber.currentUser?.name,
            processorId: barber.currentUser?.id // Use user_id, not staffId
          })
        });
        if (response.ok) {
          const updatedReq = await response.json();
          setBarber(prev => ({
            ...prev,
            cashRequests: prev.cashRequests.map(req =>
              req.id === reqId ? updatedReq : req
            )
          }));
        } else {
          const error = await response.json();
          if (error.error === 'insufficient_cash') {
            toast.error('Not Enough Cash in Drawer', error.message);
          } else if (error.error === 'Self-approval not allowed') {
            toast.error('Cannot Self-Approve', error.message);
          } else {
            toast.error('Error', error.error || error.message || 'Failed to process request');
          }
        }
      } catch (error) {
        console.error('Error processing cash request:', error);
        toast.error('Error', 'Failed to process cash request');
      }
  };

  const handleAddCashOp = async (op: CashOp) => {
      try {
        const response = await fetch('/api/cash-ops', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId: op.storeId,
            type: op.type,
            category: op.category,
            amount: op.amount,
            description: op.description,
            recordedBy: barber.currentUser?.staffId || barber.currentUser?.userId, // Send staff ID, fallback to user ID for owners
            businessId: barber.currentUser?.businessId,
            categoryId: op.categoryId,
            subCategoryId: op.subCategoryId,
            productId: op.productId,
            vendorId: op.vendorId,
            quantity: op.quantity
          })
        });
        if (response.ok) {
          const savedOp = await response.json();
          setBarber(prev => ({
            ...prev,
            cashOps: [...prev.cashOps, { ...savedOp, performedBy: op.performedBy }] // Keep original name for display
          }));
          toast.success('Expense Saved', `₹${op.amount} ${op.category || 'expense'} recorded successfully.`);
        } else {
          const err = await response.json().catch(() => ({ error: 'Unknown error' }));
          toast.error('Failed to Save Expense', err.error || 'Please try again.');
        }
      } catch (error) {
        console.error('Error creating cash operation:', error);
        toast.error('Network Error', 'Failed to save expense. Check your connection.');
      }
  };

  const handleEditCashOp = (updatedOp: CashOp) => {
    setBarber(prev => ({
      ...prev,
      cashOps: prev.cashOps.map(op => op.id === updatedOp.id ? updatedOp : op)
    }));
  };

  // Show loading state while restoring session
  if (sessionRestoring) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  // RENDER: Public Store Page
  if (appMode === 'store-page' && storePageStore) {
    return (
      <PublicStorePage
        storeId={storePageStore.storeId || storePageStore.id}
        onBack={() => { setStorePageStore(null); setAppMode('landing'); window.history.pushState({}, '', '/'); }}
        onBookNow={() => { setSelectedLandingStore(storePageStore); setAppMode('client'); }}
        onViewServices={() => { setServicesDisplayStore(storePageStore); setAppMode('landing'); }}
      />
    );
  }

  // RENDER: Store Services Display (TV screen)
  if (appMode === 'landing' && servicesDisplayStore) {
    return (
      <StoreServicesDisplay
        store={servicesDisplayStore}
        onBack={() => setServicesDisplayStore(null)}
      />
    );
  }

  // RENDER: Public Landing Page (new default)
  if (appMode === 'landing') {
    return (
      <PublicLandingPage
        onLogin={() => setAppMode('staff')}
        onRegister={() => setAppMode('register')}
        onSelectStore={(store) => {
          setSelectedLandingStore(store);
          setAppMode('client');
        }}
        onViewServices={(store) => setServicesDisplayStore(store)}
        onViewStore={(store) => {
          setStorePageStore(store);
          setAppMode('store-page');
          // Push SEO-friendly URL
          const city = (store.city || 'store').replace(/\s+/g, '');
          const name = (store.name || '').replace(/[\s'-]+/g, '');
          window.history.pushState({}, '', `/${city}/${name}`);
        }}
        onFeatures={() => setAppMode('features')}
        onPricing={() => setAppMode('pricing')}
      />
    );
  }

  // RENDER: Features Page
  if (appMode === 'features') {
    return (
      <FeaturesPage onBack={() => setAppMode('landing')} />
    );
  }

  // RENDER: Pricing Page
  if (appMode === 'pricing') {
    return (
      <PricingPage onBack={() => setAppMode('landing')} onRegister={() => setAppMode('register')} />
    );
  }

  // RENDER: Salon Owner Registration
  if (appMode === 'register') {
    return (
      <TenantOnboarding
        onSuccess={() => setAppMode('staff')}
        onBack={() => setAppMode('landing')}
      />
    );
  }

  // RENDER: Customer Self-Registration Kiosk
  if (appMode === 'kiosk' && selectedLandingStore) {
    return (
      <CustomerKiosk
        storeId={selectedLandingStore.storeId}
        businessId={selectedLandingStore.businessId}
        storeName={selectedLandingStore.name}
        onCheckIn={(appointmentId, customerName) => {
          console.log(`Kiosk check-in: ${customerName} (${appointmentId})`);
        }}
        onExit={() => {
          setSelectedLandingStore(null);
          setAppMode('staff'); // Go to login page, not landing page
        }}
      />
    );
  }

  // RENDER: Client Portal (booking flow)
  if (appMode === 'client') {
    // If coming from landing page with a selected store, filter to just that store
    const storesToShow = selectedLandingStore
      ? [selectedLandingStore]
      : barber.stores.filter(s => s.isActive);

    return (
      <ClientPortal
        stores={storesToShow}
        allStaff={barber.staff}
        onCheckIn={handleOnlineCheckIn}
        onExit={() => {
          setSelectedLandingStore(null);
          setAppMode('landing');
        }}
        currentUser={barber.currentUser}
      />
    );
  }

  // RENDER: Staff Login and Auth Views
  if (!barber.isLoggedIn) {
    if (authView === 'forgot-password') {
      return (
        <ForgotPassword
          onBack={() => setAuthView('login')}
        />
      );
    }

    if (authView === 'reset-password' && authToken) {
      return (
        <ResetPassword
          token={authToken}
          onSuccess={() => {
            setAuthView('login');
            setAuthToken('');
          }}
          onBack={() => {
            setAuthView('login');
            setAuthToken('');
          }}
        />
      );
    }

    if (authView === 'accept-invite' && authToken) {
      return (
        <AcceptInvite
          token={authToken}
          onSuccess={() => {
            setAuthView('login');
            setAuthToken('');
          }}
          onInvalidToken={() => {
            setAuthView('login');
            setAuthToken('');
          }}
        />
      );
    }

    if (authView === 'signup') {
      return (
        <TenantOnboarding
          onSuccess={() => setAuthView('login')}
          onBack={() => setAuthView('login')}
        />
      );
    }

    // Show passcode login if device is recognized and user has passcode
    if (recognizedUser && recognizedUser.hasPasscode && showPasscodeLogin) {
      return (
        <PasscodeLogin
          userId={recognizedUser.userId}
          displayName={recognizedUser.displayName}
          onLogin={(employee) => {
            setShowPasscodeLogin(false);
            setRecognizedUser(null);
            handleLogin(employee);
          }}
          onUsePassword={() => {
            setShowPasscodeLogin(false);
          }}
        />
      );
    }

    // Auto-show passcode login if user was recognized
    if (recognizedUser && recognizedUser.hasPasscode && !showPasscodeLogin) {
      // Show the passcode login option on the login page
      return (
        <LoginPage
          onLogin={handleLogin}
          onEnterClientPortal={() => setAppMode('landing')}
          onForgotPassword={() => setAuthView('forgot-password')}
          onSignup={() => setAuthView('signup')}
          recognizedUser={recognizedUser}
          onPasscodeLogin={() => setShowPasscodeLogin(true)}
          onOpenKiosk={(store) => {
            setSelectedLandingStore(store);
            setAppMode('kiosk');
          }}
        />
      );
    }

    return (
      <LoginPage
        onLogin={handleLogin}
        onEnterClientPortal={() => setAppMode('landing')}
        onForgotPassword={() => setAuthView('forgot-password')}
        onSignup={() => setAuthView('signup')}
        onOpenKiosk={(store) => {
          setSelectedLandingStore(store);
          setAppMode('kiosk');
        }}
      />
    );
  }

  // Post-login onboarding wizard
  if (showOnboarding && onboardingMeta.businessId) {
    return (
      <PostLoginOnboarding
        businessId={onboardingMeta.businessId}
        storeId={onboardingMeta.storeId}
        businessScale={onboardingMeta.businessScale}
        onComplete={() => setShowOnboarding(false)}
      />
    );
  }

  const isSuperAdmin = barber.currentUser?.role === 'SuperAdmin' || barber.currentUser?.roles?.includes('SuperAdmin');
  const isManagementRole = !isSuperAdmin && (
    barber.currentUser?.role === 'Owner' ||
    barber.currentUser?.role === 'Manager' ||
    barber.currentUser?.roles?.includes('Owner') ||
    barber.currentUser?.roles?.includes('Manager')
  );
  const isOwner = !isSuperAdmin && (barber.currentUser?.role === 'Owner' || barber.currentUser?.roles?.includes('Owner'));
  const activeRole = barber.currentUser?.role || 'Barber';

  // Owner with multiple stores shouldn't see clock panel or checked-in customers (unless they switch to Barber role)
  const isMultiStoreOwner = isOwner && barber.stores.length > 1 && activeRole === 'Owner';
  // Hide nav tabs for all roles — panels provide navigation via quick actions
  const hideNavTabs = true;
  
  // Filter incoming sessions for the current user's store
  const incomingForStore = barber.incomingSessions.filter(s => 
     isOwner || s.storeId === barber.currentUser?.storeId
  );

  // Split Incoming into "My Requests" and "General Queue"
  // "My Requests" = assigned explicitly to current user
  const myUpcomingSessions = incomingForStore.filter(s => s.employeeId === barber.currentUser?.id);
  
  // "General Queue" = unassigned OR assigned to someone else (Managers see all, Barbers see general + theirs)
  // If I'm a barber, I shouldn't see sessions assigned to *other* barbers unless I'm a manager.
  // But generally, the queue shows "Available to Pick" (no employeeId) and "My Requests".
  // Other barbers' requests are usually hidden from a regular barber to reduce clutter/poaching, 
  // but let's keep it simple: Show 'General' (no employeeId) in the main list.
  const generalQueueSessions = incomingForStore.filter(s => !s.employeeId);

  // If Manager/Owner, they might want to see "Assigned to Others" too, but let's stick to the prompt's request for "My Appointments".

  return (
    <div className={`min-h-screen bg-slate-950 pb-20 ${impersonation.isActive ? 'pt-12' : ''}`}>
      {/* Impersonation Banner */}
      {impersonation.isActive && impersonation.mode && impersonation.impersonatedUser && (
        <ImpersonationBanner
          mode={impersonation.mode}
          impersonatedUserName={impersonation.impersonatedUser.displayName}
          impersonatedBusinessName={impersonation.impersonatedUser.businessName}
          onExit={handleExitImpersonation}
        />
      )}

      {/* Passcode Setup Modal */}
      {showPasscodeSetup && pendingLoginUser && (
        <PasscodeSetup
          userId={pendingLoginUser.userId || pendingLoginUser.id || ''}
          displayName={pendingLoginUser.name || pendingLoginUser.displayName || ''}
          onComplete={() => {
            setShowPasscodeSetup(false);
            setPendingLoginUser(null);
            AuthPersistence.updatePasscodeStatus(true);
          }}
          onSkip={() => {
            setShowPasscodeSetup(false);
            setPendingLoginUser(null);
          }}
        />
      )}

      {/* Security Settings Modal */}
      {showSecuritySettings && barber.currentUser?.id && (
        <SecuritySettings
          userId={barber.currentUser.id}
          onClose={() => setShowSecuritySettings(false)}
        />
      )}

      <header className="bg-slate-900 border-b border-slate-800 p-3 sm:p-4 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <Scissors className="text-white w-5 h-5" />
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tighter text-white hidden sm:block">SalonMate</h1>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex bg-slate-800 p-1 rounded-xl">
                {isSuperAdmin ? (
                  <button 
                    onClick={() => setViewMode('superadmin')}
                    className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'superadmin' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Admin</span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => setViewMode('dashboard')}
                      className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">{t('navigation.dashboard')}</span>
                    </button>
                    
                    {!hideNavTabs && (
                      <>
                    <button
                      onClick={() => setViewMode('activity')}
                      className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'activity' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">{t('navigation.activity')}</span>
                    </button>

                    <button
                      onClick={() => setViewMode('cash')}
                      className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'cash' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">{t('navigation.cash')}</span>
                    </button>

                      <button
                          onClick={() => {
                            setSelectedStoreIdForMap(undefined);
                            setViewMode('storeOpen');
                          }}
                        className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'storeOpen' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                        <DoorOpen className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">{t('navigation.storeOpen')}</span>
                      </button>

                    {isManagementRole && (
                      <button
                        onClick={() => setViewMode('appointments')}
                        className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'appointments' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">{t('navigation.appointments')}</span>
                      </button>
                    )}

                      <button
                        onClick={() => setViewMode('services')}
                        className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'services' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">{t('navigation.services')}</span>
                      </button>

                      <button
                        onClick={() => setViewMode('productsCatalog')}
                        className={`p-2 rounded-lg transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${viewMode === 'productsCatalog' || viewMode === 'products' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Products</span>
                      </button>
                      </>
                    )}
                  </>
                )}
            </div>

            {/* Help Center */}
            <button
              onClick={() => setViewMode('help')}
              className={`p-2 rounded-xl border transition-all ${viewMode === 'help' ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-indigo-400 hover:bg-slate-700'}`}
              title="Help Center"
            >
              <BookOpen className="w-4 h-4" />
            </button>

            {/* Language Switcher */}
            <LanguageSwitcher variant="compact" />

            {/* Theme Toggle */}
            <button
              onClick={() => setIsDarkTheme(!isDarkTheme)}
              className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 hover:text-yellow-400 hover:bg-slate-700 transition-all"
              title={isDarkTheme ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDarkTheme ? <Lightbulb className="w-4 h-4" /> : <LightbulbOff className="w-4 h-4" />}
            </button>

            {/* Notification Bell */}
            {barber.currentUser?.userId && barber.currentUser?.businessId && (
              <NotificationBell
                userId={barber.currentUser.userId}
                businessId={barber.currentUser.businessId}
                onNavigate={(type) => {
                  if (type === 'cash_advance') setViewMode('cash');
                  else if (type === 'appointment') setViewMode('appointments');
                }}
              />
            )}

            <div className="h-8 w-px bg-slate-800 mx-1 sm:mx-2" />

            <div className="flex items-center gap-2 sm:gap-3 pl-1 sm:pl-2" ref={profileMenuRef}>
              <div className="hidden sm:flex flex-col items-end">
                <p className="text-xs font-black text-white">{barber.currentUser?.name}</p>
                <div className="flex items-center gap-1">
                   <span className={`w-1.5 h-1.5 rounded-full ${isManagementRole ? 'bg-orange-500' : 'bg-indigo-500'}`} />
                   <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{activeRole}</p>
                </div>
                {!isOwner && barber.currentUser?.storeName && (
                  <p className="text-[10px] font-medium text-emerald-400 truncate max-w-[120px]">{barber.currentUser.storeName}</p>
                )}
              </div>
              <div className="relative">
                <button 
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-800 border flex items-center justify-center transition-all ${isProfileMenuOpen ? 'border-indigo-500 text-white bg-slate-700' : 'border-slate-700 text-indigo-400 hover:bg-slate-700'}`}
                >
                  <User className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                
                {isProfileMenuOpen && (
                  <div className="absolute top-full right-0 mt-3 w-60 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl p-2 z-[60] animate-in fade-in zoom-in-95 duration-200">
                    <div className="px-4 py-3 border-b border-slate-700/50">
                      <p className="text-sm font-black text-white">{barber.currentUser?.name}</p>
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{activeRole}</p>
                      {!isOwner && barber.currentUser?.storeName && (
                        <p className="text-[10px] font-medium text-emerald-400 mt-1">{barber.currentUser.storeName}</p>
                      )}
                    </div>
                    
                    {/* Switch Role feature hidden - TODO: implement properly with multi-store clock-in */}
                    {/* {barber.currentUser?.roles && barber.currentUser.roles.length > 1 && (
                      <div className="py-2 border-b border-slate-700/50 mb-1">
                        <p className="px-4 text-[10px] font-black uppercase text-slate-500 mb-2">Switch Role</p>
                        {barber.currentUser.roles.map(role => (
                          role !== activeRole && (
                            <button
                              key={role}
                              onClick={() => switchRole(role)}
                              className="w-full flex items-center gap-3 px-4 py-2 text-slate-300 hover:bg-slate-700 font-bold text-sm transition-colors group"
                            >
                              <Repeat className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" />
                              {role}
                            </button>
                          )
                        ))}
                      </div>
                    )} */}

                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSecuritySettings(true);
                          setIsProfileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2 rounded-xl text-slate-300 hover:bg-slate-700 font-bold text-sm transition-colors group"
                      >
                        <Smartphone className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" /> Security
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('profile');
                          setIsProfileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2 rounded-xl text-slate-300 hover:bg-slate-700 font-bold text-sm transition-colors group"
                      >
                        <User className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" /> My Profile
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setViewMode('subscription');
                            setIsProfileMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2 rounded-xl text-slate-300 hover:bg-slate-700 font-bold text-sm transition-colors group"
                        >
                          <IndianRupee className="w-4 h-4 text-slate-500 group-hover:text-indigo-400" /> Subscription
                        </button>
                      )}
                    </div>

                    <div className="border-t border-slate-700/50 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-400/10 font-bold text-sm transition-colors"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-2 sm:px-4 mt-4 sm:mt-6">

        {viewMode === 'profile' ? (
             <UserProfile
                currentUser={barber.currentUser!}
                onBack={() => setViewMode('dashboard')}
                onUpdateUser={(updates) => {
                  setBarber(prev => ({
                    ...prev,
                    currentUser: prev.currentUser ? { ...prev.currentUser, ...updates } : undefined
                  }));
                }}
             />
        ) : viewMode === 'help' ? (
             <HelpCenter />
        ) : viewMode === 'staffDailySummary' ? (
             <StaffDailySummary
                employeeId={barber.currentUser?.staffId || barber.currentUser?.id}
                businessId={barber.currentUser?.businessId}
                employeeName={barber.currentUser?.name}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'paymentReport' && isOwner ? (
             <PaymentReport
                businessId={barber.currentUser?.businessId}
               businessName={businessName || impersonation.impersonatedUser?.businessName}
                stores={barber.stores}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'profitLoss' && isOwner ? (
             <ProfitLossReport
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'ownerDailyReport' && isOwner ? (
             <OwnerDailyReport
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'expensesReport' && isOwner ? (
             <ExpensesReport
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'staffAdvanceReport' && isOwner ? (
             <StaffAdvanceReport
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'staffPerformanceReport' && isOwner ? (
             <StaffPerformanceReport
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                staff={barber.staff}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'myPerformance' ? (
             <StaffPerformanceReport
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                staff={barber.staff}
                onBack={() => setViewMode('dashboard')}
                employeeMode={true}
                forcedStaffId={barber.currentUser?.staffId || barber.currentUser?.id}
             />
        ) : viewMode === 'clientDirectory' && isOwner ? (
             <ClientDirectory
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                staff={barber.staff}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'vendorDirectory' ? (
             <VendorDirectory
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
                currentUser={barber.currentUser}
                onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'staff-glance' && isOwner ? (
             <StaffGlance
                stores={barber.stores}
                staff={barber.staff}
                onNavigate={(view) => setViewMode(view as ViewMode)}
             />
        ) : viewMode === 'storeInsights' && isOwner ? (
             <StoreInsights
                businessId={barber.currentUser?.businessId}
                stores={barber.stores}
             />
        ) : viewMode === 'activity' ? (
             <HistoryView history={barber.history} employeeId={isOwner || isManagementRole ? undefined : (barber.currentUser?.staffId || barber.currentUser?.id)} storeId={!isOwner && isManagementRole ? barber.currentUser?.storeId : undefined} businessId={barber.currentUser?.businessId} />
        ) : viewMode === 'cash' ? (
             <CashManagement
                currentUser={barber.currentUser!}
                stores={barber.stores}
                staff={barber.staff}
                requests={barber.cashRequests}
                ops={barber.cashOps}
                onRequestAdvance={handleAddCashRequest}
                onProcessRequest={handleProcessCashRequest}
                onAddOp={handleAddCashOp}
                onEditOp={handleEditCashOp}
             />
        ) : viewMode === 'leaveApplication' ? (
             <LeaveApplication
                currentUser={barber.currentUser!}
                stores={barber.stores}
                onBack={() => setViewMode('home')}
             />
        ) : viewMode === 'mySalary' ? (
             <SalaryHistory
                currentUser={barber.currentUser!}
                stores={barber.stores}
                staff={barber.staff}
                onBack={() => setViewMode('home')}
             />
        ) : viewMode === 'cashAdvances' ? (
             <CashManagement
                currentUser={barber.currentUser!}
                stores={barber.stores}
                staff={barber.staff}
                requests={barber.cashRequests}
                ops={barber.cashOps}
                onRequestAdvance={handleAddCashRequest}
                onProcessRequest={handleProcessCashRequest}
                onAddOp={handleAddCashOp}
                onEditOp={handleEditCashOp}
                initialTab="advances"
             />
        ) : viewMode === 'storeExpenses' ? (
             <CashManagement
                currentUser={barber.currentUser!}
                stores={barber.stores}
                staff={barber.staff}
                requests={barber.cashRequests}
                ops={barber.cashOps}
                onRequestAdvance={handleAddCashRequest}
                onProcessRequest={handleProcessCashRequest}
                onAddOp={handleAddCashOp}
                onEditOp={handleEditCashOp}
                initialTab="expenses"
             />
        ) : viewMode === 'storeOpen' ? (
             <StoreOpenDashboard
                stores={barber.stores}
                staff={barber.staff}
                currentUser={barber.currentUser}
               initialStoreId={selectedStoreIdForMap}
             />
        ) : viewMode === 'services' ? (
             <ServicesList
                storeId={barber.currentUser?.storeId}
                storeName={barber.currentUser?.storeName}
                businessId={barber.currentUser?.businessId}
             />
        ) : viewMode === 'servicesCatalog' && isOwner ? (
             <ServicesCatalog businessId={barber.currentUser?.businessId} />
        ) : viewMode === 'productsCatalog' ? (
             <ProductsCatalog businessId={barber.currentUser?.businessId} isOwner={isOwner} userStoreId={barber.currentUser?.storeId} />
        ) : viewMode === 'productSales' ? (
             <ProductSales currentUser={barber.currentUser!} stores={barber.stores} staff={barber.staff} onBack={() => setViewMode('dashboard')} />
        ) : viewMode === 'creditReport' ? (
             <CreditReport currentUser={barber.currentUser!} stores={barber.stores} onBack={() => setViewMode('dashboard')} />
        ) : viewMode === 'products' ? (
             <ProductsList
                storeId={barber.currentUser?.storeId}
                storeName={barber.currentUser?.storeName}
                businessId={barber.currentUser?.businessId}
             />
        ) : viewMode === 'superadmin' && isSuperAdmin ? (
             <SuperAdminDashboard
                tenants={tenants}
                allStaff={barber.staff}
                allStores={barber.stores}
                globalHistory={barber.history}
                onImpersonate={handleImpersonate}
                currentUserId={barber.currentUser?.id}
             />
        ) : viewMode === 'settings' && isOwner ? (
             <div className="min-h-screen bg-slate-950">
               {/* Settings Tab Switcher */}
               <div className="bg-slate-900 border-b border-slate-800 sticky top-0 z-20">
                 <div className="max-w-3xl mx-auto px-4">
                   <div className="flex gap-1 py-2 overflow-x-auto no-scrollbar">
                     <button
                       onClick={() => setSettingsTab('notifications')}
                       className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                         settingsTab === 'notifications'
                           ? 'bg-indigo-600 text-white'
                           : 'text-slate-400 hover:text-white hover:bg-slate-800'
                       }`}
                     >
                       Notifications
                     </button>
                     <button
                       onClick={() => setSettingsTab('rewards')}
                       className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                         settingsTab === 'rewards'
                           ? 'bg-amber-600 text-white'
                           : 'text-slate-400 hover:text-white hover:bg-slate-800'
                       }`}
                     >
                       Rewards
                     </button>
                     <button
                       onClick={() => setSettingsTab('discounts')}
                       className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                         settingsTab === 'discounts'
                           ? 'bg-emerald-600 text-white'
                           : 'text-slate-400 hover:text-white hover:bg-slate-800'
                       }`}
                     >
                       Discounts
                     </button>
                     <button
                       onClick={() => setSettingsTab('expenses')}
                       className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                         settingsTab === 'expenses'
                           ? 'bg-orange-600 text-white'
                           : 'text-slate-400 hover:text-white hover:bg-slate-800'
                       }`}
                     >
                       Expenses
                     </button>
                     <button
                       onClick={() => setSettingsTab('support')}
                       className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                         settingsTab === 'support'
                           ? 'bg-green-600 text-white'
                           : 'text-slate-400 hover:text-white hover:bg-slate-800'
                       }`}
                     >
                       Support
                     </button>
                     <button
                       onClick={() => setSettingsTab('system')}
                       className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                         settingsTab === 'system'
                           ? 'bg-purple-600 text-white'
                           : 'text-slate-400 hover:text-white hover:bg-slate-800'
                       }`}
                     >
                       System
                     </button>
                   </div>
                 </div>
               </div>
               {settingsTab === 'notifications' ? <NotificationSettings /> : settingsTab === 'rewards' ? <RewardsSettings /> : settingsTab === 'discounts' ? <DiscountSettings stores={barber.stores} staff={barber.staff} /> : settingsTab === 'expenses' ? <ExpenseCategorySettings businessId={barber.currentUser?.businessId} /> : settingsTab === 'support' ? <SupportSettings businessId={barber.currentUser?.businessId} userId={barber.currentUser?.id} /> : <SystemSettings stores={barber.stores} businessId={barber.currentUser?.businessId} />}
             </div>
        ) : viewMode === 'subscription' && isOwner ? (
             <SubscriptionPage
               businessId={barber.currentUser?.businessId || ''}
               userId={barber.currentUser?.id || ''}
               onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'fixBilling' && isOwner ? (
             <BillingFixer
               businessId={barber.currentUser?.businessId || ''}
               stores={barber.stores}
               userId={barber.currentUser?.staffId || barber.currentUser?.id}
               onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'campaigns' && isOwner ? (
             <CampaignCreator
               businessId={barber.currentUser?.businessId || ''}
               onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'storePage' && isOwner ? (
             <ManageStorePage
               stores={barber.stores.map(s => ({ storeId: s.storeId || s.id, name: s.name }))}
               onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'storeFixer' && isOwner ? (
             <StoreSessionFixer
               businessId={barber.currentUser?.businessId || ''}
               onBack={() => setViewMode('dashboard')}
             />
        ) : viewMode === 'liveTracking' && isOwner ? (
             <LiveTrackingMap
                stores={barber.stores}
                currentUserId={barber.currentUser?.id}
                selectedStoreId={selectedStoreIdForMap}
                onStoreSelect={(storeId) => setSelectedStoreIdForMap(storeId || undefined)}
                onNavigateToStoreOps={(storeId) => {
                  setSelectedStoreIdForMap(storeId || undefined);
                  setViewMode('storeOpen');
                }}
             />
        ) : viewMode === 'appointments' ? (
             <AppointmentsDashboard
                stores={barber.stores}
                staff={barber.staff}
                currentUser={barber.currentUser}
             />
        ) : viewMode === 'staff' && isOwner ? (
             <StaffManagement
                staff={barber.staff}
                stores={barber.stores}
                onAddStaff={handleAddStaff}
                onUpdateStaff={handleUpdateStaff}
                initialSelectedEmployee={selectedEmployeeForView}
                onClearInitialSelection={() => setSelectedEmployeeForView(null)}
                currentUser={barber.currentUser}
             />
        ) : viewMode === 'stores' && isOwner ? (
             <StoreManagement
                stores={barber.stores}
                staff={barber.staff}
                businessId={barber.currentUser?.businessId}
                onAddStore={handleAddStore}
                onUpdateStore={handleUpdateStore}
                onUpdateStaffStore={handleUpdateStaffStore}
                onViewEmployee={(employee) => {
                   setSelectedEmployeeForView(employee);
                   setViewMode('staff');
                }}
                onNavigate={(view) => setViewMode(view as any)}
             />
        ) : viewMode === 'work' && !isOwner ? (
             <div className="animate-in fade-in duration-500 space-y-4">
                {/* Clock Panel */}
                <ClockPanel
                  state={barber}
                  onClockIn={handleClockIn}
                  onClockOut={handleClockOut}
                  onToggleBreak={handleToggleBreak}
                  onStoreSwitched={(newStoreId, newStoreName) => {
                    setBarber(prev => ({
                      ...prev,
                      currentUser: prev.currentUser ? {
                        ...prev.currentUser,
                        storeId: newStoreId,
                        storeName: newStoreName
                      } : prev.currentUser
                    }));
                  }}
                />

                {/* Parked Sessions Bar */}
                {barber.parkedSessions.length > 0 && (
                  <ParkedSessionsBar sessions={barber.parkedSessions} onResume={handleResumeSession} />
                )}

                {/* Active Session View */}
                {barber.activeSession && (selectedClient || barber.activeSession.client) ? (
                  <ActiveSessionView
                    session={barber.activeSession}
                    client={selectedClient || barber.activeSession.client!}
                    onUpdateSession={handleUpdateSession}
                    onCompleteSession={handleCompleteSession}
                    onCancelSession={handleCancelSession}
                    onParkSession={handleParkSession}
                    storeId={barber.currentUser?.storeId}
                    businessId={barber.currentUser?.businessId}
                    businessName={businessName || impersonation.impersonatedUser?.businessName}
                    storeName={barber.currentUser?.storeName || getEmployeeStoreName()}
                    storeAddress={barber.stores.find(s => s.storeId === barber.currentUser?.storeId || s.id === barber.currentUser?.storeId)?.address}
                    staffId={barber.currentUser?.staffId || barber.currentUser?.id}
                  />
                ) : barber.status !== BarberStatus.IDLE && !barber.activeSession ? (
                  <>
                    {/* Confirmed Appointments */}
                    {myAppointments.length > 0 && (
                      <div className="bg-gradient-to-br from-blue-900 to-slate-900 rounded-3xl overflow-hidden border border-blue-400/50 shadow-2xl animate-in slide-in-from-top-4 relative">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                        <div className="p-4 border-b border-blue-500/30 flex justify-between items-center bg-blue-900/40 backdrop-blur-sm">
                          <h3 className="font-bold text-white flex items-center gap-2">
                            <Calendar className="w-5 h-5 text-blue-300" /> My Confirmed Appointments
                          </h3>
                          <span className="bg-white text-blue-900 text-xs font-black px-2 py-1 rounded-full border border-blue-300">{myAppointments.length}</span>
                        </div>
                        <div className="divide-y divide-blue-500/20">
                          {myAppointments.map(apt => (
                            <div key={apt.appointmentId} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-blue-900/10">
                              <div className="relative z-10">
                                <div className="flex items-center gap-2">
                                  <p className="font-black text-white text-lg">{apt.customerName}</p>
                                  <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold flex items-center gap-1 border ${
                                    apt.status === 'checked_in' ? 'bg-indigo-500 text-white border-indigo-400/50' : 'bg-blue-500 text-white border-blue-400/50'
                                  }`}>
                                    {apt.status === 'checked_in' ? 'Checked In' : 'Confirmed'}
                                  </span>
                                </div>
                                <p className="text-blue-300/80 text-sm mt-1">
                                  {apt.appointmentStartTime?.slice(0, 5)} • {apt.services?.map((s: any) => s.name).join(', ') || 'Services pending'}
                                </p>
                              </div>
                              <div className="flex gap-2 relative z-10">
                                <button onClick={() => handleNoShowAppointment(apt)} className="px-4 py-3 bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 rounded-xl font-bold text-sm">No-Show</button>
                                <button onClick={() => handleStartAppointment(apt)} className="bg-white text-blue-900 hover:bg-blue-50 border-2 border-transparent hover:border-blue-200 px-6 py-3 rounded-xl font-black text-sm shadow-xl flex items-center gap-2">
                                  Start Service <ArrowRightIcon className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* New Client Walk-in */}
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                      <div className="flex items-center gap-3 mb-4 sm:mb-6 px-2 sm:px-4">
                        <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-500" />
                        <h2 className="text-xl sm:text-2xl font-bold">New Client Walk-in</h2>
                      </div>
                      <ClientSearch
                        onSelectClient={handleStartSession}
                        history={barber.history}
                        businessId={barber.currentUser?.businessId}
                      />
                    </div>
                  </>
                ) : null}

                {/* Store Checked-In Customers */}
                {storeCheckedInAppointments.length > 0 && !barber.activeSession && (
                  <div className="rounded-3xl overflow-hidden border shadow-xl animate-in slide-in-from-top-4 relative bg-emerald-50/80 border-emerald-200 text-slate-900 dark:bg-gradient-to-br dark:from-emerald-900 dark:to-slate-900 dark:border-emerald-400/50 dark:shadow-2xl">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                    <div className="p-4 border-b border-emerald-200 flex justify-between items-center bg-emerald-100/70 backdrop-blur-sm dark:border-emerald-500/30 dark:bg-emerald-900/40">
                      <h3 className="font-bold text-emerald-900 flex items-center gap-2 dark:text-white">
                        <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-300" /> Checked-In Customers
                      </h3>
                      <span className="bg-white text-emerald-900 text-xs font-black px-2 py-1 rounded-full border border-emerald-300">{storeCheckedInAppointments.length}</span>
                    </div>
                    <div className="divide-y divide-emerald-200 dark:divide-emerald-500/20">
                      {storeCheckedInAppointments.map(apt => (
                        <div key={apt.appointmentId} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-emerald-50/60 dark:bg-emerald-900/10">
                          <div className="relative z-10">
                            <div className="flex items-center gap-2">
                              <p className="font-black text-emerald-950 text-lg dark:text-white">{apt.customerName}</p>
                              <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full uppercase font-bold border border-emerald-500 dark:bg-emerald-500 dark:border-emerald-400/50">Checked In</span>
                            </div>
                            <p className="text-emerald-800 text-sm mt-0.5 flex items-center gap-2 dark:text-emerald-200">
                              <Clock className="w-3 h-3" />
                              {apt.appointmentStartTime?.slice(0, 5)} ({apt.totalDurationMinutes} min)
                            </p>
                            {apt.assignedStaffId && (
                              <p className="text-emerald-700/80 text-xs mt-1 dark:text-emerald-300/70">
                                Assigned to: {barber.staff.find(s => (s.staffId || s.id) === apt.assignedStaffId)?.name || 'Staff'}
                              </p>
                            )}
                            {!apt.assignedStaffId && (
                              <p className="text-amber-700 text-xs mt-1 font-bold dark:text-amber-400">Unassigned - waiting for stylist</p>
                            )}
                          </div>
                          <div className="flex gap-2 relative z-10">
                            <button onClick={() => setConfirmLeftWithoutService(apt)} className="px-4 py-3 bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 rounded-xl font-bold text-sm flex items-center gap-2 dark:bg-red-500/20 dark:text-red-400 dark:hover:bg-red-500/30 dark:border-red-500/30">
                              <X className="w-4 h-4" /> Left
                            </button>
                            {barber.status !== BarberStatus.IDLE && (!apt.assignedStaffId || apt.assignedStaffId === (barber.currentUser?.staffId || barber.currentUser?.id)) && (
                              <button onClick={() => handleStartAppointment(apt)} className="bg-emerald-600 text-white hover:bg-emerald-500 border-2 border-emerald-600 px-6 py-3 rounded-xl font-black text-sm shadow-xl flex items-center gap-2 dark:bg-white dark:text-emerald-900 dark:hover:bg-emerald-50 dark:border-transparent dark:hover:border-emerald-200">
                                Start Service <ArrowRightIcon className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Online Check-ins */}
                {incomingForStore.length > 0 && barber.status !== BarberStatus.IDLE && !barber.activeSession && (
                  <div className="bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 text-left">
                    <div className="p-4 bg-indigo-600/20 border-b border-indigo-500/30 flex justify-between items-center">
                      <h3 className="font-bold text-white flex items-center gap-2">
                        <Globe className="w-5 h-5 text-indigo-400" /> Total Online Check-ins
                      </h3>
                      <span className="bg-indigo-600 text-white text-xs font-bold px-2 py-1 rounded-full">{incomingForStore.length}</span>
                    </div>
                    <div className="divide-y divide-slate-700/50">
                      {incomingForStore.map(session => (
                        <div key={session.id} className="p-4 flex justify-between items-center">
                          <div>
                            <p className="font-bold text-white text-lg">{session.client?.name}</p>
                            <p className="text-slate-400 text-sm">{session.client?.phone}</p>
                            {session.employeeName ? (
                              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-indigo-300">
                                <Star className="w-3 h-3 text-indigo-400" /> Requested: {session.employeeName}
                              </div>
                            ) : (
                              <div className="mt-1 text-xs text-slate-500">Any Professional</div>
                            )}
                            <div className="flex gap-2 mt-1">
                              {session.services.map(s => (
                                <span key={s.id} className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded">{s.name}</span>
                              ))}
                            </div>
                          </div>
                          <button
                            onClick={() => handleAcceptOnlineSession(session)}
                            className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-xl font-bold text-sm shadow-lg"
                          >
                            Accept & Start
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
             </div>
        ) : isManagementRole ? (
           viewMode === 'dashboard' ? (
                <div className="animate-in fade-in duration-500">
                    {/* Owner Panel - visible to owners only */}
                    {isOwner && (
                      <OwnerPanel
                        stores={barber.stores}
                        staff={barber.staff}
                        onNavigate={(view) => setViewMode(view as ViewMode)}
                        currentUser={barber.currentUser}
                      />
                    )}

                    {/* Manager Panel when idle */}
                    {!isOwner && barber.status === BarberStatus.IDLE && (
                      <ManagerPanel
                        stores={barber.stores}
                        staff={barber.staff}
                        history={barber.history}
                        onNavigate={(view) => setViewMode(view as ViewMode)}
                        currentUser={barber.currentUser}
                        barberStatus={barber.status}
                        onClockIn={handleClockIn}
                      />
                    )}

                    {/* Clocked-in manager: show welcome + stats + quick nav */}
                    {!isOwner && barber.status !== BarberStatus.IDLE && (
                      <>
                        {!barber.activeSession && (
                          <div className="space-y-6">
                            {/* Welcome Header */}
                            <div className="px-1">
                              <h1 className="text-2xl sm:text-3xl font-black text-white">
                                Welcome back{barber.currentUser?.name ? `, ${barber.currentUser.name.split(' ')[0]}` : ''}
                              </h1>
                              <p className="text-slate-400 mt-1 text-sm">Here's your shift at a glance</p>
                            </div>

                            {/* Today's Stats */}
                            {(() => {
                              const myId = barber.currentUser?.staffId || barber.currentUser?.id;
                              const todaySessions = barber.history.filter(s => {
                                const isToday = s.endTime && isSameDay(s.endTime, Date.now());
                                return isToday && s.employeeId === myId;
                              });
                              const revenue = todaySessions.reduce((acc, s) => acc + (s.totalAmount || 0) + ((s.tipAmount as number) || 0), 0);
                              return (
                                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                                  <div className="min-w-0 bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30">
                                    <div className="flex items-center gap-2 sm:gap-3">
                                      <div className="p-2 sm:p-2.5 rounded-xl bg-indigo-500/20 flex-shrink-0">
                                        <IndianRupee className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70 truncate">Today's Revenue</p>
                                        <p className="text-lg sm:text-2xl font-black text-white mt-0.5">₹{revenue.toLocaleString('en-IN')}</p>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="min-w-0 bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-2xl p-3 sm:p-4 border border-emerald-500/30">
                                    <div className="flex items-center gap-2 sm:gap-3">
                                      <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-500/20 flex-shrink-0">
                                        <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300/70 truncate">Sessions</p>
                                        <p className="text-lg sm:text-2xl font-black text-white mt-0.5">{todaySessions.length}</p>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3 sm:mb-4 px-1">Quick Actions</h2>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                              {[
                                { id: 'staffDailySummary', label: 'My Day', desc: 'Daily summary', icon: BarChart3, iconColor: 'text-cyan-400', iconBg: 'bg-cyan-500/20', borderColor: 'border-cyan-500/30', hoverBorder: 'hover:border-cyan-400/50' },
                                { id: 'work', label: t('navigation.work'), desc: 'Shift & clients', icon: Briefcase, iconColor: 'text-indigo-400', iconBg: 'bg-indigo-500/20', borderColor: 'border-indigo-500/30', hoverBorder: 'hover:border-indigo-400/50' },
                                { id: 'activity', label: t('navigation.activity'), desc: 'Session history', icon: Activity, iconColor: 'text-amber-400', iconBg: 'bg-amber-500/20', borderColor: 'border-amber-500/30', hoverBorder: 'hover:border-amber-400/50' },
                                { id: 'cash', label: t('navigation.cash'), desc: 'Cash & expenses', icon: Wallet, iconColor: 'text-teal-400', iconBg: 'bg-teal-500/20', borderColor: 'border-teal-500/30', hoverBorder: 'hover:border-teal-400/50' },
                                { id: 'leaveApplication', label: 'Leave', desc: 'Manage leave', icon: CalendarX2, iconColor: 'text-rose-400', iconBg: 'bg-rose-500/20', borderColor: 'border-rose-500/30', hoverBorder: 'hover:border-rose-400/50' },
                                { id: 'mySalary', label: 'My Salary', desc: 'Payslip history', icon: Wallet, iconColor: 'text-cyan-400', iconBg: 'bg-cyan-500/20', borderColor: 'border-cyan-500/30', hoverBorder: 'hover:border-cyan-400/50' },
                                { id: 'storeOpen', label: t('navigation.storeOpen'), desc: 'Open or close store', icon: DoorOpen, iconColor: 'text-orange-400', iconBg: 'bg-orange-500/20', borderColor: 'border-orange-500/30', hoverBorder: 'hover:border-orange-400/50' },
                                { id: 'storeExpenses', label: 'Store Expenses', desc: 'Add & view expenses', icon: Banknote, iconColor: 'text-rose-400', iconBg: 'bg-rose-500/20', borderColor: 'border-rose-500/30', hoverBorder: 'hover:border-rose-400/50' },
                                { id: 'appointments', label: t('navigation.appointments'), desc: 'Upcoming bookings', icon: Calendar, iconColor: 'text-cyan-400', iconBg: 'bg-cyan-500/20', borderColor: 'border-cyan-500/30', hoverBorder: 'hover:border-cyan-400/50' },
                                { id: 'services', label: t('navigation.services'), desc: 'Service catalog', icon: Scissors, iconColor: 'text-pink-400', iconBg: 'bg-pink-500/20', borderColor: 'border-pink-500/30', hoverBorder: 'hover:border-pink-400/50' },
                                { id: 'products', label: 'Products', desc: 'Store products', icon: Package, iconColor: 'text-violet-400', iconBg: 'bg-violet-500/20', borderColor: 'border-violet-500/30', hoverBorder: 'hover:border-violet-400/50' },
                                { id: 'productSales', label: 'Product Sales', desc: 'Sales history', icon: ShoppingBag, iconColor: 'text-orange-400', iconBg: 'bg-orange-500/20', borderColor: 'border-orange-500/30', hoverBorder: 'hover:border-orange-400/50' },
                                { id: 'creditReport', label: 'Credit Report', desc: 'Outstanding credits', icon: CreditCard, iconColor: 'text-red-400', iconBg: 'bg-red-500/20', borderColor: 'border-red-500/30', hoverBorder: 'hover:border-red-400/50' },
                                { id: 'vendorDirectory', label: 'Inventory', desc: 'Vendors & stock', icon: Truck, iconColor: 'text-orange-400', iconBg: 'bg-orange-500/20', borderColor: 'border-orange-500/30', hoverBorder: 'hover:border-orange-400/50' },
                              ].map(item => {
                                const Icon = item.icon;
                                return (
                                  <button
                                    key={item.id}
                                    onClick={() => setViewMode(item.id as ViewMode)}
                                    className={`group relative bg-slate-900/80 rounded-2xl p-3 sm:p-4 border ${item.borderColor} ${item.hoverBorder} transition-all duration-300 text-left hover:scale-[1.02] hover:shadow-xl hover:shadow-black/20 active:scale-[0.98] min-w-0`}
                                  >
                                    <div className="relative z-10">
                                      <div className={`inline-flex p-2.5 sm:p-3 rounded-xl ${item.iconBg} mb-2 sm:mb-3`}>
                                        <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${item.iconColor}`} />
                                      </div>
                                      <div className="flex items-start justify-between">
                                        <div>
                                          <h3 className="font-bold text-white text-sm sm:text-base truncate">{item.label}</h3>
                                          <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">{item.desc}</p>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors mt-0.5 flex-shrink-0" />
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Active session view for clocked-in managers */}
                        {barber.activeSession && (selectedClient || barber.activeSession.client) && (
                          <ActiveSessionView
                            session={barber.activeSession}
                            client={selectedClient || barber.activeSession.client!}
                            onUpdateSession={handleUpdateSession}
                            onCompleteSession={handleCompleteSession}
                            onCancelSession={handleCancelSession}
                            onParkSession={handleParkSession}
                            storeId={barber.currentUser?.storeId}
                            businessId={barber.currentUser?.businessId}
                            businessName={businessName || impersonation.impersonatedUser?.businessName}
                            storeName={barber.currentUser?.storeName || getEmployeeStoreName()}
                            storeAddress={barber.stores.find(s => s.storeId === barber.currentUser?.storeId || s.id === barber.currentUser?.storeId)?.address}
                            staffId={barber.currentUser?.staffId || barber.currentUser?.id}
                          />
                        )}
                      </>
                    )}

                </div>
           ) : (
                null
           )
        ) : (
          <>
            {viewMode === 'dashboard' ? (
              <>
                {/* Barber Panel when idle */}
                {barber.status === BarberStatus.IDLE && !barber.lastShiftCompletionTime && (
                  <BarberPanel
                    stores={barber.stores}
                    history={barber.history}
                    onNavigate={(view) => setViewMode(view as ViewMode)}
                    currentUser={barber.currentUser}
                    barberStatus={barber.status}
                    onClockIn={handleClockIn}
                  />
                )}

                {/* Clocked-in barber: show welcome + stats + quick nav */}
                {barber.status !== BarberStatus.IDLE && !barber.activeSession && (
                  <div className="animate-in fade-in duration-500 space-y-6">
                    {/* Welcome Header */}
                    <div className="px-1">
                      <h1 className="text-2xl sm:text-3xl font-black text-white">
                        Welcome back{barber.currentUser?.name ? `, ${barber.currentUser.name.split(' ')[0]}` : ''}
                      </h1>
                      <p className="text-slate-400 mt-1 text-sm">Here's your shift at a glance</p>
                    </div>

                    {/* Today's Stats */}
                    {(() => {
                      const myId = barber.currentUser?.staffId || barber.currentUser?.id;
                      const todaySessions = barber.history.filter(s => {
                        const isToday = s.endTime && isSameDay(s.endTime, Date.now());
                        const isMine = !myId || s.employeeId === myId;
                        return isToday && isMine;
                      });
                      const revenue = todaySessions.reduce((acc, s) => acc + (s.totalAmount || 0) + ((s.tipAmount as number) || 0), 0);
                      return (
                        <div className="grid grid-cols-2 gap-2 sm:gap-3">
                          <div className="min-w-0 bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30">
                            <div className="flex items-center gap-2 sm:gap-3">
                              <div className="p-2 sm:p-2.5 rounded-xl bg-indigo-500/20 flex-shrink-0">
                                <IndianRupee className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70 truncate">Today's Revenue</p>
                                <p className="text-lg sm:text-2xl font-black text-white mt-0.5">₹{revenue.toLocaleString('en-IN')}</p>
                              </div>
                            </div>
                          </div>
                          <div className="min-w-0 bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-2xl p-3 sm:p-4 border border-emerald-500/30">
                            <div className="flex items-center gap-2 sm:gap-3">
                              <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-500/20 flex-shrink-0">
                                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300/70 truncate">Sessions</p>
                                <p className="text-lg sm:text-2xl font-black text-white mt-0.5">{todaySessions.length}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Quick Actions */}
                    <div>
                      <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3 sm:mb-4 px-1">Quick Actions</h2>
                      <div className="grid grid-cols-2 gap-2 sm:gap-3">
                        {(() => {
                          // Count pending advance requests visible to this user (for badge)
                          const pendingAdvanceCount = (barber.currentUser?.canApproveAdvances || isOwner)
                            ? barber.cashRequests.filter(r => r.status === 'PENDING' && (isOwner || r.storeId === barber.currentUser?.storeId)).length
                            : 0;
                          return [
                          { id: 'staffDailySummary', label: 'My Day', desc: 'Daily summary', icon: BarChart3, iconColor: 'text-cyan-400', iconBg: 'bg-cyan-500/20', borderColor: 'border-cyan-500/30', hoverBorder: 'hover:border-cyan-400/50', badge: 0 },
                          { id: 'myPerformance', label: 'My Performance', desc: 'Your analytics', icon: TrendingUp, iconColor: 'text-violet-400', iconBg: 'bg-violet-500/20', borderColor: 'border-violet-500/30', hoverBorder: 'hover:border-violet-400/50', badge: 0 },
                          { id: 'work', label: t('navigation.work'), desc: 'Shift & clients', icon: Briefcase, iconColor: 'text-indigo-400', iconBg: 'bg-indigo-500/20', borderColor: 'border-indigo-500/30', hoverBorder: 'hover:border-indigo-400/50', badge: 0 },
                          { id: 'activity', label: t('navigation.activity'), desc: 'Session history', icon: Activity, iconColor: 'text-amber-400', iconBg: 'bg-amber-500/20', borderColor: 'border-amber-500/30', hoverBorder: 'hover:border-amber-400/50', badge: 0 },
                          { id: 'cashAdvances', label: 'Cash Advance', desc: pendingAdvanceCount > 0 ? `${pendingAdvanceCount} pending` : 'Request advance', icon: HandCoins, iconColor: 'text-emerald-400', iconBg: 'bg-emerald-500/20', borderColor: 'border-emerald-500/30', hoverBorder: 'hover:border-emerald-400/50', badge: pendingAdvanceCount },
                          { id: 'leaveApplication', label: 'Leave', desc: 'Apply for leave', icon: CalendarX2, iconColor: 'text-rose-400', iconBg: 'bg-rose-500/20', borderColor: 'border-rose-500/30', hoverBorder: 'hover:border-rose-400/50', badge: 0 },
                          { id: 'mySalary', label: isOwner ? 'Salaries' : 'My Salary', desc: isOwner ? 'Disbursement records' : 'Payslip history', icon: Wallet, iconColor: 'text-cyan-400', iconBg: 'bg-cyan-500/20', borderColor: 'border-cyan-500/30', hoverBorder: 'hover:border-cyan-400/50', badge: 0 },
                          { id: 'storeOpen', label: t('navigation.storeOpen'), desc: 'Open or close store', icon: DoorOpen, iconColor: 'text-orange-400', iconBg: 'bg-orange-500/20', borderColor: 'border-orange-500/30', hoverBorder: 'hover:border-orange-400/50', badge: 0 },
                          { id: 'storeExpenses', label: 'Store Expenses', desc: 'Add & view expenses', icon: Banknote, iconColor: 'text-rose-400', iconBg: 'bg-rose-500/20', borderColor: 'border-rose-500/30', hoverBorder: 'hover:border-rose-400/50', badge: 0 },
                          { id: 'appointments', label: t('navigation.appointments'), desc: 'Upcoming bookings', icon: Calendar, iconColor: 'text-cyan-400', iconBg: 'bg-cyan-500/20', borderColor: 'border-cyan-500/30', hoverBorder: 'hover:border-cyan-400/50', badge: 0 },
                          { id: 'services', label: t('navigation.services'), desc: 'Service catalog', icon: Scissors, iconColor: 'text-pink-400', iconBg: 'bg-pink-500/20', borderColor: 'border-pink-500/30', hoverBorder: 'hover:border-pink-400/50', badge: 0 },
                          { id: 'products', label: 'Products', desc: 'View products', icon: Package, iconColor: 'text-violet-400', iconBg: 'bg-violet-500/20', borderColor: 'border-violet-500/30', hoverBorder: 'hover:border-violet-400/50', badge: 0 },
                          { id: 'productSales', label: 'Product Sales', desc: 'Sales history', icon: ShoppingBag, iconColor: 'text-orange-400', iconBg: 'bg-orange-500/20', borderColor: 'border-orange-500/30', hoverBorder: 'hover:border-orange-400/50', badge: 0 },
                          { id: 'creditReport', label: 'Credit Report', desc: 'Outstanding credits', icon: CreditCard, iconColor: 'text-red-400', iconBg: 'bg-red-500/20', borderColor: 'border-red-500/30', hoverBorder: 'hover:border-red-400/50', badge: 0 },
                          { id: 'vendorDirectory', label: 'Inventory', desc: 'Vendors & stock', icon: Truck, iconColor: 'text-orange-400', iconBg: 'bg-orange-500/20', borderColor: 'border-orange-500/30', hoverBorder: 'hover:border-orange-400/50', badge: 0 },
                          ...(isOwner ? [{ id: 'subscription', label: 'Subscription', desc: 'Plan & billing', icon: IndianRupee, iconColor: 'text-yellow-400', iconBg: 'bg-yellow-500/20', borderColor: 'border-yellow-500/30', hoverBorder: 'hover:border-yellow-400/50', badge: 0 }] : []),
                        ];
                        })().map(item => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              onClick={() => setViewMode(item.id as ViewMode)}
                              className={`group relative bg-slate-900/80 rounded-2xl p-3 sm:p-4 border ${item.borderColor} ${item.hoverBorder} transition-all duration-300 text-left hover:scale-[1.02] hover:shadow-xl hover:shadow-black/20 active:scale-[0.98] min-w-0`}
                            >
                              {item.badge > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5 z-20 shadow-lg animate-pulse">
                                  {item.badge}
                                </span>
                              )}
                              <div className="relative z-10">
                                <div className={`inline-flex p-2.5 sm:p-3 rounded-xl ${item.iconBg} mb-2 sm:mb-3`}>
                                  <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${item.iconColor}`} />
                                </div>
                                <div className="flex items-start justify-between">
                                  <div>
                                    <h3 className="font-bold text-white text-sm sm:text-base truncate">{item.label}</h3>
                                    <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">{item.desc}</p>
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors mt-0.5 flex-shrink-0" />
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* 1. MY APPOINTMENTS / REQUESTS */}
                {barber.status !== BarberStatus.IDLE && myUpcomingSessions.length > 0 && !barber.activeSession && (
                    <div className="mb-6 bg-gradient-to-br from-indigo-900 to-slate-900 rounded-3xl overflow-hidden border border-indigo-400/50 shadow-2xl animate-in slide-in-from-top-4 relative">
                         {/* Shine effect */}
                         <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-400/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                         
                         <div className="p-4 border-b border-indigo-500/30 flex justify-between items-center bg-indigo-900/40 backdrop-blur-sm">
                            <h3 className="font-bold text-white flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-indigo-300" /> My Upcoming Appointments
                            </h3>
                            <span className="bg-white text-indigo-900 text-xs font-black px-2 py-1 rounded-full border border-indigo-300">{myUpcomingSessions.length}</span>
                        </div>
                        <div className="divide-y divide-indigo-500/20">
                            {myUpcomingSessions.map(session => (
                                <div key={session.id} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-indigo-900/10">
                                    <div className="relative z-10">
                                        <div className="flex items-center gap-2">
                                            <p className="font-black text-white text-lg">{session.client?.name}</p>
                                            <span className="text-[10px] bg-indigo-500 text-white px-2 py-0.5 rounded-full uppercase font-bold flex items-center gap-1 border border-indigo-400/50">
                                                <Star className="w-3 h-3 fill-current" /> Priority Request
                                            </span>
                                        </div>
                                        <p className="text-indigo-200 text-sm mt-0.5 flex items-center gap-2">
                                            {session.client?.phone}
                                        </p>
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {session.services.map(s => (
                                                <span key={s.id} className="text-xs font-bold bg-indigo-950/50 border border-indigo-500/30 text-indigo-200 px-2 py-1 rounded-md">{s.name}</span>
                                            ))}
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => handleAcceptOnlineSession(session)}
                                        className="w-full sm:w-auto bg-white text-indigo-900 hover:bg-indigo-50 border-2 border-transparent hover:border-indigo-200 px-6 py-3 rounded-xl font-black text-sm shadow-xl flex items-center justify-center gap-2 relative z-10"
                                    >
                                        Start Appointment <ArrowRightIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* 1.5 CONFIRMED APPOINTMENTS FROM DATABASE */}
                {myAppointments.length > 0 && !barber.activeSession && (
                    <div className="mb-6 bg-gradient-to-br from-blue-900 to-slate-900 rounded-3xl overflow-hidden border border-blue-400/50 shadow-2xl animate-in slide-in-from-top-4 relative">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                        
                        <div className="p-4 border-b border-blue-500/30 flex justify-between items-center bg-blue-900/40 backdrop-blur-sm">
                            <h3 className="font-bold text-white flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-blue-300" /> Confirmed Appointments
                            </h3>
                            <span className="bg-white text-blue-900 text-xs font-black px-2 py-1 rounded-full border border-blue-300">{myAppointments.length}</span>
                        </div>
                        <div className="divide-y divide-blue-500/20">
                            {myAppointments.map(apt => (
                                <div key={apt.appointmentId} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-blue-900/10">
                                    <div className="relative z-10">
                                        <div className="flex items-center gap-2">
                                            <p className="font-black text-white text-lg">{apt.customerName}</p>
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold flex items-center gap-1 border ${
                                                apt.status === 'checked_in' 
                                                  ? 'bg-indigo-500 text-white border-indigo-400/50' 
                                                  : 'bg-blue-500 text-white border-blue-400/50'
                                            }`}>
                                                {apt.status === 'checked_in' ? 'Checked In' : 'Confirmed'}
                                            </span>
                                        </div>
                                        <p className="text-blue-200 text-sm mt-0.5 flex items-center gap-2">
                                            <Bell className="w-3 h-3" /> 
                                            {apt.appointmentStartTime?.slice(0, 5)} ({apt.totalDurationMinutes} min)
                                        </p>
                                        <p className="text-blue-300 text-sm mt-0.5">
                                            ₹{apt.estimatedAmount?.toLocaleString('en-IN') || 0}
                                        </p>
                                    </div>
                                    <div className="flex gap-2 relative z-10">
                                      <button
                                        onClick={() => handleNoShowAppointment(apt)}
                                        className="px-4 py-3 bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                                      >
                                        No-Show
                                      </button>
                                      <button
                                        onClick={() => handleStartAppointment(apt)}
                                        className="bg-white text-blue-900 hover:bg-blue-50 border-2 border-transparent hover:border-blue-200 px-6 py-3 rounded-xl font-black text-sm shadow-xl flex items-center justify-center gap-2"
                                      >
                                        Start Service <ArrowRightIcon className="w-4 h-4" />
                                      </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* 1.75 STORE CHECKED-IN CUSTOMERS */}
                {(barber.status !== BarberStatus.IDLE || isManagementRole) && storeCheckedInAppointments.length > 0 && !barber.activeSession && (
                  <div className="mb-6 rounded-3xl overflow-hidden border shadow-xl animate-in slide-in-from-top-4 relative bg-emerald-50/80 border-emerald-200 text-slate-900 dark:bg-gradient-to-br dark:from-emerald-900 dark:to-slate-900 dark:border-emerald-400/50 dark:shadow-2xl">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                    <div className="p-4 border-b border-emerald-200 flex justify-between items-center bg-emerald-100/70 backdrop-blur-sm dark:border-emerald-500/30 dark:bg-emerald-900/40">
                      <h3 className="font-bold text-emerald-900 flex items-center gap-2 dark:text-white">
                        <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-300" /> Checked-In Customers
                      </h3>
                      <span className="bg-white text-emerald-900 text-xs font-black px-2 py-1 rounded-full border border-emerald-300">{storeCheckedInAppointments.length}</span>
                    </div>
                    <div className="divide-y divide-emerald-200 dark:divide-emerald-500/20">
                      {storeCheckedInAppointments.map(apt => (
                        <div key={apt.appointmentId} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-emerald-50/60 dark:bg-emerald-900/10">
                          <div className="relative z-10">
                            <div className="flex items-center gap-2">
                              <p className="font-black text-emerald-950 text-lg dark:text-white">{apt.customerName}</p>
                              <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full uppercase font-bold border border-emerald-500 dark:bg-emerald-500 dark:border-emerald-400/50">
                                Checked In
                              </span>
                            </div>
                            <p className="text-emerald-800 text-sm mt-0.5 flex items-center gap-2 dark:text-emerald-200">
                              <Clock className="w-3 h-3" />
                              {apt.appointmentStartTime?.slice(0, 5)} ({apt.totalDurationMinutes} min)
                            </p>
                            {apt.assignedStaffId && (
                              <p className="text-emerald-700/80 text-xs mt-1 dark:text-emerald-300/70">
                                Assigned to: {barber.staff.find(s => (s.staffId || s.id) === apt.assignedStaffId)?.name || 'Staff'}
                              </p>
                            )}
                            {!apt.assignedStaffId && (
                              <p className="text-amber-700 text-xs mt-1 font-bold dark:text-amber-400">Unassigned - waiting for stylist</p>
                            )}
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2 relative z-10 w-full sm:w-auto">
                            <button
                            onClick={() => setConfirmLeftWithoutService(apt)}
                            className="w-full sm:w-auto px-4 py-3 bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 rounded-xl font-bold text-sm flex items-center justify-center gap-2 dark:bg-red-500/20 dark:text-red-400 dark:hover:bg-red-500/30 dark:border-red-500/30"
                            >
                            <X className="w-4 h-4" /> Left
                            </button>
                          {(!apt.assignedStaffId || apt.assignedStaffId === (barber.currentUser?.staffId || barber.currentUser?.id)) && (
                            <button
                            onClick={() => handleStartAppointment(apt)}
                            className="w-full sm:w-auto bg-emerald-600 text-white hover:bg-emerald-500 border-2 border-emerald-600 px-6 py-3 rounded-xl font-black text-sm shadow-xl flex items-center justify-center gap-2 dark:bg-white dark:text-emerald-900 dark:hover:bg-emerald-50 dark:border-transparent dark:hover:border-emerald-200"
                            >
                            Start Service <ArrowRightIcon className="w-4 h-4" />
                            </button>
                          )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. GENERAL QUEUE */}
                {barber.status !== BarberStatus.IDLE && generalQueueSessions.length > 0 && !barber.activeSession && (
                    <div className="mb-6 bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 shadow-xl animate-in slide-in-from-top-4">
                        <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
                            <h3 className="font-bold text-white flex items-center gap-2">
                                <Users className="w-5 h-5 text-slate-400" /> General Online Queue
                            </h3>
                            <span className="bg-slate-700 text-slate-300 text-xs font-bold px-2 py-1 rounded-full border border-slate-600">{generalQueueSessions.length}</span>
                        </div>
                        <div className="divide-y divide-slate-700/50">
                            {generalQueueSessions.map(session => (
                                <div key={session.id} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <p className="font-bold text-white text-lg">{session.client?.name}</p>
                                            <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded uppercase">Waiting</span>
                                        </div>
                                        <p className="text-slate-400 text-sm mt-0.5 flex items-center gap-2">
                                            {session.client?.phone} 
                                        </p>
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {session.services.map(s => (
                                                <span key={s.id} className="text-xs font-bold bg-slate-900 border border-slate-700 text-slate-300 px-2 py-1 rounded-md">{s.name}</span>
                                            ))}
                                            {session.services.length === 0 && <span className="text-xs italic text-slate-500">No services selected</span>}
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => handleAcceptOnlineSession(session)}
                                        className="w-full sm:w-auto bg-green-600 hover:bg-green-500 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center gap-2"
                                    >
                                        Accept & Seat <ArrowRightIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {barber.activeSession && (selectedClient || barber.activeSession.client) && (
                  <ActiveSessionView
                    session={barber.activeSession}
                    client={selectedClient || barber.activeSession.client!}
                    onUpdateSession={handleUpdateSession}
                    onCompleteSession={handleCompleteSession}
                    onCancelSession={handleCancelSession}
                    onParkSession={handleParkSession}
                    storeId={barber.currentUser?.storeId}
                    businessId={barber.currentUser?.businessId}
                    businessName={businessName || impersonation.impersonatedUser?.businessName}
                    storeName={barber.currentUser?.storeName || getEmployeeStoreName()}
                    storeAddress={barber.stores.find(s => s.storeId === barber.currentUser?.storeId || s.id === barber.currentUser?.storeId)?.address}
                    staffId={barber.currentUser?.staffId || barber.currentUser?.id}
                  />
                )}

                {barber.status === BarberStatus.IDLE && barber.lastShiftCompletionTime && isSameDay(barber.lastShiftCompletionTime, Date.now()) && (
                  <div className="mt-20 text-center px-4">
                    <div className="inline-flex p-6 bg-slate-900 rounded-full mb-6">
                      <CheckCircle className="w-16 h-16 text-green-500" />
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">Great job today!</h2>
                    <p className="text-slate-500 max-w-sm mx-auto">Your shift is complete. You earned ₹{barber.history.filter(s => s.endTime && isSameDay(s.endTime, Date.now()) && s.employeeId === (barber.currentUser?.staffId || barber.currentUser?.id)).reduce((a, b) => a + (b.totalAmount || 0) + ((b.tipAmount as number) || 0), 0).toLocaleString('en-IN')} today.</p>
                    <div className="mt-8">
                      <button onClick={() => setViewMode('activity')} className="text-indigo-400 font-bold flex items-center gap-2 mx-auto hover:underline">
                        View Daily Summary <ArrowRightIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              null
            )}
          </>
        )}
      </main>

      {/* Confirmation Modal: Left Without Service */}
      {confirmLeftWithoutService && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-2xl shadow-2xl border border-slate-700 overflow-hidden">
            <div className="p-6 text-center">
              <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <X className="w-7 h-7 text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">Left Without Service?</h3>
              <p className="text-slate-400 text-sm">
                Are you sure <span className="text-white font-semibold">{confirmLeftWithoutService.customerName}</span> left without getting any service?
              </p>
            </div>
            <div className="flex border-t border-slate-700">
              <button
                onClick={() => setConfirmLeftWithoutService(null)}
                className="flex-1 py-4 text-slate-300 hover:bg-slate-800 font-bold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleLeftWithoutService(confirmLeftWithoutService)}
                className="flex-1 py-4 text-red-400 hover:bg-red-500/10 font-bold text-sm border-l border-slate-700 transition-colors"
              >
                Yes, Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {showCompletionMessage && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 bg-green-600 text-white px-6 py-3 sm:px-8 sm:py-4 rounded-full shadow-2xl flex items-center gap-3 z-50 animate-bounce w-[90%] sm:w-auto justify-center">
          <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
          <span className="font-bold text-sm sm:text-base">Session Completed & Recorded!</span>
        </div>
      )}

      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-slate-700 p-6 animate-in zoom-in-95 duration-200">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <LogOut className="w-8 h-8 text-red-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Sign Out?</h3>
              <p className="text-slate-400 text-sm">Your current shift and history will be saved.</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmLogout}
                className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors shadow-lg"
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {showClockOutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-slate-700 p-6 animate-in zoom-in-95 duration-200">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <LogOut className="w-8 h-8 text-orange-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Clock Out?</h3>
              <p className="text-slate-400 text-sm">Are you sure you want to clock out? This will end your shift for the day.</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowClockOutModal(false)}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmClockOut}
                className="flex-1 py-3 px-4 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl transition-colors shadow-lg"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stale Session Prompt — shown when employee tries to clock in with unclosed prev-day session */}
      {showStaleOnClockIn && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-amber-500/30 p-6 animate-in zoom-in-95 duration-200">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Previous Day Not Closed</h3>
              <p className="text-slate-400 text-sm">{showStaleOnClockIn.message}</p>
            </div>
            <div className="bg-slate-800/50 rounded-xl p-4 mb-4 border border-slate-700">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 text-sm">Carry-forward cash</span>
                <span className="text-amber-400 font-bold text-lg">₹{(showStaleOnClockIn.carryForwardCash || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowStaleOnClockIn(null)}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    const staffId = barber.currentUser?.staffId || barber.currentUser?.id;
                    const res = await fetch('/api/clock/close-and-clockin', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        staffId,
                        storeId: showStaleOnClockIn.storeId,
                        closingCash: showStaleOnClockIn.carryForwardCash,
                        method: 'app',
                      })
                    });
                    if (res.ok) {
                      const data = await res.json();
                      toast.success('Clocked In', 'Previous day closed and you are now clocked in');
                      setBarber(prev => ({
                        ...prev,
                        status: BarberStatus.ACTIVE,
                        shiftStartTime: Date.now(),
                        activeClockId: data.data?.clockId,
                      }));
                      setStoreOpenStatus(prev => ({ ...prev, [showStaleOnClockIn.storeId]: true }));
                    } else {
                      const err = await res.json();
                      toast.error('Failed', err.message || 'Could not process clock-in');
                    }
                  } catch (e) {
                    toast.error('Error', 'Failed to process. Please try again.');
                  }
                  setShowStaleOnClockIn(null);
                }}
                className="flex-1 py-3 px-4 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl transition-colors shadow-lg"
              >
                Close & Clock In
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Store Close Prompt — shown after last employee clocks out */}
      {showStoreCloseOnClockOut && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-slate-700 p-6 animate-in zoom-in-95 duration-200">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <DoorOpen className="w-8 h-8 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">You're the last one!</h3>
              <p className="text-slate-400 text-sm">No other employees are clocked in. Would you like to close the store?</p>
            </div>
            <div className="space-y-3 mb-6">
              <div>
                <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Closing Cash (₹)</label>
                <input
                  type="number"
                  value={clockOutClosingCash}
                  onChange={(e) => setClockOutClosingCash(e.target.value)}
                  placeholder="Enter drawer cash amount"
                  className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-3 px-4 outline-none text-white text-lg"
                />
              </div>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={clockOutClosingResponsibility}
                  onChange={(e) => setClockOutClosingResponsibility(e.target.checked)}
                  className="mt-1 rounded"
                />
                <span className="text-sm text-slate-300">I take responsibility for the closing cash amount and confirm the store is ready to close</span>
              </label>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowStoreCloseOnClockOut(false)}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors border border-slate-700"
              >
                Skip
              </button>
              <button
                onClick={async () => {
                  if (!clockOutClosingResponsibility) {
                    toast.error('Please accept responsibility', 'Check the responsibility box to close the store');
                    return;
                  }
                  try {
                    const storeId = barber.currentUser?.storeId;
                    if (storeId) {
                      await fetch('/api/store-operations/close', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          storeId,
                          closedBy: barber.currentUser?.staffId || barber.currentUser?.id,
                          closingCash: clockOutClosingCash ? parseFloat(clockOutClosingCash) : 0,
                          forceClose: true,
                        })
                      });
                      toast.success('Store Closed', 'Store has been closed for the day');
                    }
                  } catch (e) {
                    console.error('Failed to close store:', e);
                  }
                  setShowStoreCloseOnClockOut(false);
                }}
                disabled={!clockOutClosingResponsibility}
                className="flex-1 py-3 px-4 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold rounded-xl transition-colors shadow-lg"
              >
                Close Store
              </button>
            </div>
          </div>
        </div>
      )}

      {showFirstArrivalModal && barber.currentUser && getEmployeeStore() && (
        <FirstArrivalStoreOpen
          store={getEmployeeStore()!}
          currentUser={barber.currentUser}
          onOpenStore={handleFirstArrivalStoreOpen}
          onCancel={() => setShowFirstArrivalModal(false)}
          onClockInAfterOpen={handleClockInAfterStoreOpen}
        />
      )}

      {/* Geofence Exit Prompt - asks employee to take break when outside store */}
      <GeofenceExitPrompt
        isVisible={geofenceMonitor.showPrompt}
        geofenceStatus={locationTracking.geofenceStatus}
        storeName={getEmployeeStoreName()}
        onTakeBreak={geofenceMonitor.handleTakeBreak}
        onDeclineBreak={geofenceMonitor.handleDeclineBreak}
        onDismiss={geofenceMonitor.handleDismiss}
      />

      {showStoreClosedModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-3xl shadow-2xl border border-slate-700 p-6 animate-in zoom-in-95 duration-200">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <DoorOpen className="w-8 h-8 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Cannot Start Shift</h3>
              <p className="text-slate-400 text-sm">The store is not open yet. Please wait for a manager to open the store first.</p>
            </div>
            <button
              onClick={() => setShowStoreClosedModal(false)}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors shadow-lg"
            >
              OK, Got It
            </button>
          </div>
        </div>
      )}

      {/* Shift Summary Modal - shown after clock-out */}
      {showShiftSummary && barber.currentUser && lastShiftData && (
        <ShiftSummaryModal
          isOpen={showShiftSummary}
          onClose={() => {
            setShowShiftSummary(false);
            setLastShiftData(null);
          }}
          staffId={barber.currentUser.staffId || barber.currentUser.id}
          shiftStartTime={lastShiftData.shiftStartTime}
          shiftEndTime={lastShiftData.shiftEndTime}
          totalBreakTime={lastShiftData.totalBreakTime}
          totalRevenue={lastShiftData.totalRevenue}
          totalSessions={lastShiftData.totalSessions}
          clockId={lastShiftData.clockId}
        />
      )}
    </div>
  );
};

const AppWithErrorBoundary: React.FC = () => (
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

export default AppWithErrorBoundary;
