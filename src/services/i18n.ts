import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

// Importez vos fichiers JSON
import en from '../locales/en.json';
import fr from '../locales/fr.json';

i18next.use(initReactI18next).init({
  compatibilityJSON: 'v4',
  lng: 'fr',
  fallbackLng: 'en',
  resources: {
    en: { translation: en },
    fr: { translation: fr },
  },
  interpolation: {
    escapeValue: false,
  },
});

export default i18next;