import React, { useState, useRef, useEffect } from 'react';
import { Globe, Loader2, ChevronDown, Check } from 'lucide-react';
import { useLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from '../src/i18n';

interface LanguageSwitcherProps {
  variant?: 'default' | 'compact' | 'minimal';
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ variant = 'default' }) => {
  const { language, setLanguage, isChangingLanguage } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Get current language info
  const currentLang = SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectLanguage = (langCode: SupportedLanguage) => {
    if (langCode !== language) {
      setLanguage(langCode);
    }
    setIsOpen(false);
  };

  if (variant === 'minimal') {
    return (
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          disabled={isChangingLanguage}
          className="flex items-center gap-1 text-slate-400 hover:text-white transition-colors disabled:opacity-50"
          title="Change language"
        >
          {isChangingLanguage ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Globe className="w-4 h-4" />
          )}
          <span className="text-xs font-bold uppercase">{language}</span>
          <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-2 py-1 w-36 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleSelectLanguage(lang.code as SupportedLanguage)}
                className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between hover:bg-slate-700 transition-colors ${
                  language === lang.code ? 'text-indigo-400' : 'text-slate-300'
                }`}
              >
                <span>{lang.nativeLabel}</span>
                {language === lang.code && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          disabled={isChangingLanguage}
          className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all disabled:opacity-50"
          title="Change language"
        >
          {isChangingLanguage ? (
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          ) : (
            <Globe className="w-4 h-4 text-indigo-400" />
          )}
          <span className="text-sm font-bold text-white">{currentLang.nativeLabel}</span>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-2 py-1 w-44 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleSelectLanguage(lang.code as SupportedLanguage)}
                className={`w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-slate-700 transition-colors ${
                  language === lang.code ? 'text-indigo-400 bg-slate-700/50' : 'text-slate-300'
                }`}
              >
                <div className="flex flex-col">
                  <span className="font-medium">{lang.nativeLabel}</span>
                  <span className="text-xs text-slate-500">{lang.label}</span>
                </div>
                {language === lang.code && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Default variant - full dropdown with labels
  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isChangingLanguage}
        className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700 rounded-xl transition-all disabled:opacity-50"
      >
        {isChangingLanguage ? (
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
        ) : (
          <Globe className="w-4 h-4 text-indigo-400" />
        )}
        <span className="font-medium text-white">{currentLang.nativeLabel}</span>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 py-2 w-48 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50">
          <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Select Language
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              onClick={() => handleSelectLanguage(lang.code as SupportedLanguage)}
              className={`w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-slate-700 transition-colors ${
                language === lang.code ? 'text-indigo-400 bg-slate-700/50' : 'text-slate-300'
              }`}
            >
              <div className="flex flex-col">
                <span className="font-medium">{lang.nativeLabel}</span>
                <span className="text-xs text-slate-500">{lang.label}</span>
              </div>
              {language === lang.code && <Check className="w-4 h-4 text-indigo-400" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
