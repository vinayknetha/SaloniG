import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Scissors, Lock, User, Phone, ArrowRight, Globe, Loader2, KeyRound, UserPlus, Store as StoreIcon, ChevronRight, Star, Eye, EyeOff, Sun, Moon } from 'lucide-react';
import { BarberAnimation } from './BarberAnimation';
import { Employee, Store } from '../types';
import { useToast } from '../src/contexts';
import { LanguageSwitcher } from './LanguageSwitcher';

interface RecognizedUser {
  userId: string;
  displayName: string;
  hasPasscode: boolean;
}

interface LoginPageProps {
  onLogin: (employee: Employee) => void;
  onEnterClientPortal: () => void;
  onForgotPassword?: () => void;
  onSignup?: () => void;
  recognizedUser?: RecognizedUser | null;
  onPasscodeLogin?: () => void;
  onOpenKiosk?: (store: Store) => void;
}

const KIOSK_STORE_KEY = 'salonmate_kiosk_store';

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onEnterClientPortal, onForgotPassword, onSignup, recognizedUser, onPasscodeLogin, onOpenKiosk }) => {
  const { t } = useTranslation(['auth', 'toasts']);
  const toast = useToast();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('salonmate-theme') !== 'light';
  });

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    localStorage.setItem('salonmate-theme', newDark ? 'dark' : 'light');
    if (newDark) {
      document.documentElement.classList.remove('light-theme');
    } else {
      document.documentElement.classList.add('light-theme');
    }
  };

  const isPhone = /^\d+$/.test(identifier) && identifier.length > 0;

  // Kiosk Mode states
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [savedKioskStore, setSavedKioskStore] = useState<Store | null>(null);

  // Load saved kiosk store from localStorage and fetch stores
  useEffect(() => {
    if (onOpenKiosk) {
      // Load saved store
      const savedStore = localStorage.getItem(KIOSK_STORE_KEY);
      if (savedStore) {
        try {
          setSavedKioskStore(JSON.parse(savedStore));
        } catch (e) {
          localStorage.removeItem(KIOSK_STORE_KEY);
        }
      }

      // Fetch stores
      const fetchStores = async () => {
        setLoadingStores(true);
        try {
          const response = await fetch('/api/stores?isActive=true&limit=100');
          const result = await response.json();
          setStores(result.data || []);
        } catch (error) {
          console.error('Failed to fetch stores:', error);
        } finally {
          setLoadingStores(false);
        }
      };
      fetchStores();
    }
  }, [onOpenKiosk]);

  const handleOpenKiosk = (store: Store) => {
    // Save to localStorage for frequent use
    localStorage.setItem(KIOSK_STORE_KEY, JSON.stringify(store));
    setSavedKioskStore(store);
    if (onOpenKiosk) {
      onOpenKiosk(store);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!identifier || !password) {
      toast.warning(t('toasts:warning.missingFields'), t('toasts:warning.pleaseEnterEmailPassword'));
      return;
    }

    setIsLoading(true);

    try {
      // Determine if identifier is email or phone
      const loginBody = identifier.includes('@')
        ? { email: identifier, password }
        : { phone: identifier, password };

      // Authenticate against the API
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginBody)
      });

      if (response.ok) {
        const result = await response.json();
        const user = result.data;
        
        console.log('[LoginPage] Login response user data:', {
          userId: user.userId,
          staffId: user.staffId,
          id: user.id,
          displayName: user.displayName,
          email: user.email
        });

        onLogin({
          id: user.staffId || user.id,
          staffId: user.staffId || user.id,
          userId: user.userId,  // Add userId for passcode setup
          name: user.displayName || user.name,
          email: user.email,
          role: user.role || user.designation || 'Staff',
          roles: user.roles || [user.role || 'Staff'],
          storeId: user.storeId,
          storeName: user.storeName,
          businessId: user.businessId,
          canOpenStore: user.canOpenStore || false,
          canCloseStore: user.canCloseStore || false,
          onboardingCompleted: user.onboardingCompleted,
          businessScale: user.businessScale
        });
      } else {
        const error = await response.json();
        toast.error(t('toasts:error.loginFailed'), error.message || t('toasts:error.invalidCredentials'));
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error(t('toasts:error.loginFailed'), t('toasts:error.unableToConnect'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-x-hidden overflow-y-auto bg-slate-950">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Theme toggle + Language Switcher in top right */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <button
          onClick={toggleTheme}
          className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 hover:bg-slate-700 transition-all"
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? (
            <Sun className="w-5 h-5 text-amber-400" />
          ) : (
            <Moon className="w-5 h-5 text-indigo-400" />
          )}
        </button>
        <LanguageSwitcher variant="compact" />
      </div>

      <div className="w-full max-w-5xl relative z-10 flex flex-col items-center lg:flex-row lg:items-stretch gap-8 lg:gap-16">
        {/* Left side — Video animation (hidden on mobile, big on desktop) */}
        <div className="hidden lg:flex flex-col items-center justify-center flex-1 bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl">
          <div className="flex-1 w-full flex items-center justify-center min-h-0">
            <div className="relative aspect-square w-full max-w-[420px] max-h-full">
              <video
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 w-full h-full object-contain rounded-3xl"
                poster=""
              >
                <source src="/barber-animation.mp4" type="video/mp4" />
                {/* Fallback to SVG animation if video fails */}
              </video>
              {/* Ribbon to cover watermark on cape */}
              <div className="absolute left-[52%] top-[50%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                <div className="relative bg-gradient-to-r from-indigo-600 to-purple-600 !text-white font-extrabold tracking-wide px-3 py-1 text-xs shadow-md [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
                  SalonMate
                  <span className="absolute left-0 -bottom-2 w-0 h-0 border-t-[8px] border-t-indigo-900 border-l-[8px] border-l-transparent" />
                  <span className="absolute right-0 -bottom-2 w-0 h-0 border-t-[8px] border-t-purple-900 border-r-[8px] border-r-transparent" />
                </div>
              </div>
            </div>
          </div>
          <h1 className="text-4xl font-black tracking-tighter text-white mt-4">
            SalonMate
          </h1>
          <p className="text-slate-400 font-medium text-base mt-1">
            {t('login.subtitle')}
          </p>
        </div>

        {/* Mobile — video animation + title above form */}
        <div className="lg:hidden text-center mb-2 mt-14 w-full">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-[2rem] p-5 shadow-2xl flex flex-col items-center">
            <div className="w-[180px] h-[180px] rounded-2xl overflow-hidden flex items-center justify-center relative">
              <video
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-contain"
              >
                <source src="/barber-animation.mp4" type="video/mp4" />
              </video>
              {/* Ribbon to cover watermark on cape */}
              <div className="absolute left-[60%] top-[52%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                <div className="relative bg-gradient-to-r from-indigo-600 to-purple-600 !text-white font-black tracking-wide px-3 py-1 text-[11px] shadow-md [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
                  SalonMate
                  <span className="absolute left-0 -bottom-1 w-0 h-0 border-t-[4px] border-t-indigo-900 border-l-[4px] border-l-transparent" />
                  <span className="absolute right-0 -bottom-1 w-0 h-0 border-t-[4px] border-t-purple-900 border-r-[4px] border-r-transparent" />
                </div>
              </div>
            </div>
            <h1 className="text-3xl font-black tracking-tighter text-white mt-3 mb-1">
              SalonMate
            </h1>
            <p className="text-slate-400 font-medium text-sm">
              {t('login.subtitle')}
            </p>
          </div>
        </div>

        {/* Right side — Login Form */}
        <div className="w-full max-w-md">
        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl">
          {/* Quick Passcode Login Option */}
          {recognizedUser && recognizedUser.hasPasscode && onPasscodeLogin && (
            <div className="mb-6">
              <button
                onClick={onPasscodeLogin}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-3"
              >
                <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                  <span className="text-lg font-bold">
                    {recognizedUser.displayName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="text-left">
                  <div className="text-sm opacity-80">{t('login.welcomeBack')}</div>
                  <div className="font-black">{recognizedUser.displayName}</div>
                </div>
                <KeyRound className="w-5 h-5 ml-auto" />
              </button>
              <div className="flex items-center gap-4 my-4">
                <div className="flex-1 h-px bg-slate-700" />
                <span className="text-slate-500 text-xs font-medium">{t('login.orSignInWithEmail')}</span>
                <div className="flex-1 h-px bg-slate-700" />
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 sm:space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">{t('login.emailLabel')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  {isPhone ? <Phone className="h-5 w-5 text-slate-500" /> : <User className="h-5 w-5 text-slate-500" />}
                </div>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t('login.emailPlaceholder')}
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 sm:py-4 pl-12 pr-4 outline-none text-white transition-all placeholder:text-slate-600"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">{t('login.passwordLabel')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('login.passwordPlaceholder')}
                  className="w-full bg-slate-800/50 border border-slate-700 focus:border-indigo-500 rounded-2xl py-3 sm:py-4 pl-12 pr-12 outline-none text-white transition-all placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {onForgotPassword && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={onForgotPassword}
                  className="text-sm text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
                >
                  {t('login.forgotPassword')}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black py-3 sm:py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {t('login.signingIn')}
                </>
              ) : (
                <>
                  {t('login.signInButton')} <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {onSignup && (
            <div className="mt-4 pt-4 border-t border-slate-800">
              <p className="text-center text-slate-500 text-sm">
                {t('login.newBusiness')}{' '}
                <button
                  onClick={onSignup}
                  className="text-indigo-400 font-bold hover:text-indigo-300 transition-colors"
                >
                  {t('login.createAccount')}
                </button>
              </p>
            </div>
          )}

          <div className="mt-6">
            <button
              onClick={onEnterClientPortal}
              className="w-full py-4 border-2 border-slate-700 hover:border-indigo-500 hover:bg-slate-800/50 rounded-2xl text-slate-300 font-bold flex items-center justify-center gap-3 transition-all group"
            >
              <div className="bg-indigo-500/20 p-2 rounded-full group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                <Globe className="w-4 h-4 text-indigo-400 group-hover:text-white" />
              </div>
              {t('login.customerPortalButton')}
            </button>
          </div>

          {/* Kiosk Mode Section */}
          {onOpenKiosk && (
            <div className="mt-6 pt-6 border-t border-slate-800">
              <div className="flex items-center gap-2 mb-4">
                <UserPlus className="w-5 h-5 text-emerald-500" />
                <h3 className="font-bold text-white">Customer Registration Kiosk</h3>
              </div>

              {/* Quick Access - Saved Store */}
              {savedKioskStore && (
                <button
                  onClick={() => handleOpenKiosk(savedKioskStore)}
                  className="w-full mb-3 p-4 bg-gradient-to-r from-emerald-600/20 to-teal-600/20 border-2 border-emerald-500/50 hover:border-emerald-400 rounded-2xl text-left transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-emerald-500 p-2 rounded-xl">
                      <Star className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="text-xs text-emerald-400 font-medium">Quick Access</div>
                      <div className="text-white font-bold">{savedKioskStore.name}</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              )}

              {/* Store Selection */}
              <div className="space-y-2">
                <p className="text-slate-500 text-xs font-medium ml-1">
                  {savedKioskStore ? 'Or select a different store:' : 'Select a store to open kiosk:'}
                </p>
                {loadingStores ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
                  </div>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                    {stores.map((store) => (
                      <button
                        key={store.storeId}
                        onClick={() => handleOpenKiosk(store)}
                        className={`w-full p-3 rounded-xl text-left transition-all flex items-center gap-3 ${
                          savedKioskStore?.storeId === store.storeId
                            ? 'bg-slate-700/50 border border-slate-600'
                            : 'bg-slate-800/50 border border-slate-700 hover:border-emerald-500/50 hover:bg-slate-800'
                        }`}
                      >
                        <StoreIcon className="w-4 h-4 text-slate-400" />
                        <span className="text-white font-medium text-sm">{store.name}</span>
                        {savedKioskStore?.storeId === store.storeId && (
                          <span className="ml-auto text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">Saved</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
