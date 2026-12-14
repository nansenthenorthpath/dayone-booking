import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { smoothly } from '../lib/smoothly';
import { ua } from './ua';

export type Language = 'en' | 'ua';
const STORAGE_KEY = 'language';

const readStored = (): Language | null => {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'en' || value === 'ua' ? value : null;
  } catch {
    return null;
  }
};

const detect = (): Language => readStored() ?? (navigator.language.toLowerCase().startsWith('uk') ? 'ua' : 'en');

void i18n.use(initReactI18next).init({
  lng: detect(),
  fallbackLng: 'en',
  resources: { ua: { translation: ua } },
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  returnEmptyString: false,
});

document.documentElement.lang = i18n.language === 'ua' ? 'uk' : 'en';

export const setLanguage = (language: Language): void => {
  smoothly(() => void i18n.changeLanguage(language));
  document.documentElement.lang = language === 'ua' ? 'uk' : 'en';
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    return;
  }
};

export default i18n;

export const t = (key: string): string => i18n.t(key);
