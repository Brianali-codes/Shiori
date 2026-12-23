import 'intl-pluralrules';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { ar, bn, es, fr, hi, pt, zh } from './locales/translations';
import {
  type AppLanguage,
  type LanguagePreference,
  LANGUAGE_META,
  normalizeLanguageCode,
  SUPPORTED_LANGUAGES,
} from './types';

export const LANGUAGE_STORAGE_KEY = '@shiori_language';

const deviceLanguage = normalizeLanguageCode(getLocales()[0]?.languageCode);

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      zh: { translation: zh },
      hi: { translation: hi },
      es: { translation: es },
      ar: { translation: ar },
      fr: { translation: fr },
      bn: { translation: bn },
      pt: { translation: pt },
    },
    lng: deviceLanguage,
    fallbackLng: 'en',
    supportedLngs: [...SUPPORTED_LANGUAGES],
    interpolation: { escapeValue: false },
  });
}

export async function initAppLanguage(): Promise<LanguagePreference> {
  try {
    const saved = (await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)) as LanguagePreference | null;
    if (saved && saved !== 'system' && (SUPPORTED_LANGUAGES as readonly string[]).includes(saved)) {
      await i18n.changeLanguage(saved);
      return saved;
    }
    const sys = normalizeLanguageCode(getLocales()[0]?.languageCode);
    await i18n.changeLanguage(sys);
    return 'system';
  } catch {
    return 'system';
  }
}

export async function setAppLanguage(preference: LanguagePreference) {
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, preference);
  const resolved: AppLanguage =
    preference === 'system'
      ? normalizeLanguageCode(getLocales()[0]?.languageCode)
      : preference;
  await i18n.changeLanguage(resolved);
  return {
    preference,
    language: resolved,
    isRTL: Boolean(LANGUAGE_META[resolved].rtl),
  };
}

export { i18n, LANGUAGE_META, SUPPORTED_LANGUAGES };
export type { AppLanguage, LanguagePreference };