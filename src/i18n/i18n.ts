import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Import English translations
import enCommon from '../locales/en/common.json';
import enAuth from '../locales/en/auth.json';
import enDashboard from '../locales/en/dashboard.json';
import enSession from '../locales/en/session.json';
import enToasts from '../locales/en/toasts.json';
import enCash from '../locales/en/cash.json';

// Import Hindi translations
import hiCommon from '../locales/hi/common.json';
import hiAuth from '../locales/hi/auth.json';
import hiDashboard from '../locales/hi/dashboard.json';
import hiSession from '../locales/hi/session.json';
import hiToasts from '../locales/hi/toasts.json';
import hiCash from '../locales/hi/cash.json';

// Import Malayalam translations
import mlCommon from '../locales/ml/common.json';
import mlAuth from '../locales/ml/auth.json';
import mlDashboard from '../locales/ml/dashboard.json';
import mlSession from '../locales/ml/session.json';
import mlToasts from '../locales/ml/toasts.json';
import mlCash from '../locales/ml/cash.json';

const STORAGE_KEY = 'salonig_preferred_language';

// Supported languages configuration - easily extensible
export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिंदी' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം' },
] as const;

export type SupportedLanguageCode = typeof SUPPORTED_LANGUAGES[number]['code'];

// Get list of supported language codes
export const SUPPORTED_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map(l => l.code);

// Get stored language preference
const getStoredLanguage = (): string => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && SUPPORTED_LANGUAGE_CODES.includes(stored as SupportedLanguageCode)) {
      return stored;
    }
  } catch {
    // localStorage not available
  }
  return 'en';
};

const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    dashboard: enDashboard,
    session: enSession,
    toasts: enToasts,
    cash: enCash,
  },
  hi: {
    common: hiCommon,
    auth: hiAuth,
    dashboard: hiDashboard,
    session: hiSession,
    toasts: hiToasts,
    cash: hiCash,
  },
  ml: {
    common: mlCommon,
    auth: mlAuth,
    dashboard: mlDashboard,
    session: mlSession,
    toasts: mlToasts,
    cash: mlCash,
  },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getStoredLanguage(),
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGE_CODES,

    defaultNS: 'common',
    ns: ['common', 'auth', 'dashboard', 'session', 'toasts', 'cash'],

    interpolation: {
      escapeValue: false, // React already escapes values
    },

    react: {
      useSuspense: false, // Disable suspense for better UX during language switching
    },
  });

// Export a function to change language and persist
export const changeLanguage = async (lang: string): Promise<void> => {
  if (SUPPORTED_LANGUAGE_CODES.includes(lang as SupportedLanguageCode)) {
    await i18n.changeLanguage(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // localStorage not available
    }
  }
};

export default i18n;
