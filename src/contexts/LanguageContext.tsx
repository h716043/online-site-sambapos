'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations, Language, TranslationDictionary } from '@/locales/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (path: string, defaultValue?: string) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('tr');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('language') as Language;
      if (stored && ['tr', 'en', 'de', 'ru', 'ar'].includes(stored)) {
        setLanguageState(stored);
      } else {
        // Fallback to browser language
        const browserLang = navigator.language.split('-')[0] as Language;
        if (['tr', 'en', 'de', 'ru', 'ar'].includes(browserLang)) {
          setLanguageState(browserLang);
        }
      }
    } catch (e) {}
    setMounted(true);
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('language', lang);
    } catch (e) {}
  };

  // Translation function helper
  const t = (path: string, defaultValue?: string): string => {
    const keys = path.split('.');
    let current: any = translations[language] || translations['tr'];
    
    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        // Fallback to Turkish
        let fallback: any = translations['tr'];
        for (const fKey of keys) {
          if (fallback && typeof fallback === 'object' && fKey in fallback) {
            fallback = fallback[fKey];
          } else {
            return defaultValue || path;
          }
        }
        return typeof fallback === 'string' ? fallback : (defaultValue || path);
      }
    }

    return typeof current === 'string' ? current : (defaultValue || path);
  };

  // Prevent flash/SSR hydration mismatch by rendering children only when mounted (for client values)
  // But wait, to keep SSR fast, we can render the children anyway, but fallback to base lang.
  // Actually, standard hydration is fine if the server runs with default lang 'tr'.
  // However, returning a mounted check or just returning provider is standard.
  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within LanguageProvider');
  }
  return context;
}
