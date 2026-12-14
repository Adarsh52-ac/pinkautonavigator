import { createContext, useContext, useState } from 'react';
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import kok from '../locales/kok.json';
import mr from '../locales/mr.json';

const translations = { en, kok, hi, mr };

const I18nContext = createContext();

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('pinkride_lang') || 'en');

  const changeLanguage = (nextLang) => {
    if (translations[nextLang]) {
      setLang(nextLang);
      localStorage.setItem('pinkride_lang', nextLang);
    }
  };

  const t = (path) => {
    const parts = path.split('.');
    let current = translations[lang] || en;
    for (const part of parts) {
      current = current?.[part];
    }
    if (current !== undefined) return current;
    let fallback = en;
    for (const part of parts) {
      fallback = fallback?.[part];
    }
    return fallback || path;
  };

  return (
    <I18nContext.Provider value={{ lang, changeLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
