import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage as i18nChangeLanguage, SUPPORTED_LANGUAGE_CODES, type SupportedLanguageCode } from './i18n';

const STORAGE_KEY = 'salonig_preferred_language';

// Re-export the type for convenience
export type SupportedLanguage = SupportedLanguageCode;

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  isChangingLanguage: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

interface LanguageProviderProps {
  children: ReactNode;
}

// Helper to check if a language code is supported
const isSupportedLanguage = (code: string): code is SupportedLanguage => {
  return SUPPORTED_LANGUAGE_CODES.includes(code as SupportedLanguage);
};

export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  const { i18n } = useTranslation();
  // Normalize language code on init (handle 'en-US' -> 'en', etc.)
  const initialLang = i18n.language?.substring(0, 2);
  const [language, setLanguageState] = useState<SupportedLanguage>(
    isSupportedLanguage(initialLang) ? initialLang : 'en'
  );
  const [isChangingLanguage, setIsChangingLanguage] = useState(false);

  // Sync with i18n language changes
  useEffect(() => {
    const handleLanguageChanged = (lng: string) => {
      // Normalize language code (handle 'en-US' -> 'en', etc.)
      const normalizedLang = lng?.substring(0, 2);
      if (isSupportedLanguage(normalizedLang)) {
        setLanguageState(normalizedLang);
      }
    };

    i18n.on('languageChanged', handleLanguageChanged);
    return () => {
      i18n.off('languageChanged', handleLanguageChanged);
    };
  }, [i18n]);

  // Initialize language from localStorage on first mount only
  const [initialized, setInitialized] = useState(false);
  useEffect(() => {
    if (initialized) return;

    const initLanguage = async () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored && isSupportedLanguage(stored)) {
          const currentNormalized = i18n.language?.substring(0, 2);
          if (currentNormalized !== stored) {
            await i18nChangeLanguage(stored);
          }
        }
        setInitialized(true);
      } catch {
        // localStorage not available
        setInitialized(true);
      }
    };

    initLanguage();
  }, [initialized, i18n]);

  const setLanguage = useCallback(async (lang: SupportedLanguage) => {
    // Use i18n.language directly to avoid stale React state issues
    const currentLang = i18n.language?.substring(0, 2) as SupportedLanguage;
    if (lang === currentLang) return;

    setIsChangingLanguage(true);
    try {
      await i18nChangeLanguage(lang);
      // State will be updated via the languageChanged event listener

      // Sync with backend (optional - silently fails if not logged in)
      try {
        await fetch('/api/profile/language', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: lang }),
        });
      } catch {
        // Silently ignore - user might not be logged in
      }
    } finally {
      setIsChangingLanguage(false);
    }
  }, [i18n]);

  return (
    <LanguageContext.Provider value={{
      language,
      setLanguage,
      isChangingLanguage
    }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};

// Helper hook to sync language after login
export const useSyncLanguageOnLogin = () => {
  const { setLanguage } = useLanguage();

  return useCallback(async (preferredLanguage?: string) => {
    if (preferredLanguage && isSupportedLanguage(preferredLanguage)) {
      await setLanguage(preferredLanguage);
    }
  }, [setLanguage]);
};
