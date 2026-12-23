export const SUPPORTED_LANGUAGES = [
  'en',
  'zh',
  'hi',
  'es',
  'ar',
  'fr',
  'bn',
  'pt',
] as const;

export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export type LanguagePreference = AppLanguage | 'system';

export const LANGUAGE_META: Record<
  AppLanguage,
  { label: string; nativeLabel: string; rtl?: boolean }
> = {
  en: { label: 'English', nativeLabel: 'English' },
  zh: { label: 'Chinese', nativeLabel: '简体中文' },
  hi: { label: 'Hindi', nativeLabel: 'हिन्दी' },
  es: { label: 'Spanish', nativeLabel: 'Español' },
  ar: { label: 'Arabic', nativeLabel: 'العربية', rtl: true },
  fr: { label: 'French', nativeLabel: 'Français' },
  bn: { label: 'Bengali', nativeLabel: 'বাংলা' },
  pt: { label: 'Portuguese', nativeLabel: 'Português' },
};

export function normalizeLanguageCode(tag?: string | null): AppLanguage {
  if (!tag) return 'en';
  const base = tag.toLowerCase().split(/[-_]/)[0];
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(base)
    ? (base as AppLanguage)
    : 'en';
}