import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../services/i18n';

export type SupportedLanguage = 'en' | 'fr';

type LanguageContextValue = {
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  t: typeof i18n.t;
};

const STORAGE_KEY = 'user-language';

const normalizeLanguage = (language?: string | null): SupportedLanguage => (
  language === 'en' || language === 'fr' ? language : 'fr'
);

const LanguageContext = createContext<LanguageContextValue>({
  language: 'fr',
  setLanguage: async () => {},
  toggleLanguage: async () => {},
  t: i18n.t.bind(i18n),
});

export const LanguageProvider = ({ children }: { children: React.ReactNode }) => {
  const [language, setCurrentLanguage] = useState<SupportedLanguage>(normalizeLanguage(i18n.language));

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((savedLang) => {
      const nextLanguage = normalizeLanguage(savedLang);
      if (nextLanguage !== language) {
        setCurrentLanguage(nextLanguage);
      }
      i18n.changeLanguage(nextLanguage);
    });
  }, []);

  const setLanguage = async (nextLanguage: SupportedLanguage) => {
    setCurrentLanguage(nextLanguage);
    await i18n.changeLanguage(nextLanguage);
    await AsyncStorage.setItem(STORAGE_KEY, nextLanguage);
  };

  const toggleLanguage = async () => {
    const newLang = language === 'fr' ? 'en' : 'fr';
    await setLanguage(newLang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t: i18n.t.bind(i18n) }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
