import type { TranslationSchema } from './en';
import { en } from './en';

const withFallback = (overrides: Partial<Record<string, any>>): TranslationSchema =>
  ({
    ...en,
    ...overrides,
    tabs: { ...en.tabs, ...overrides.tabs },
    home: { ...en.home, ...overrides.home },
    search: { ...en.search, ...overrides.search },
    filters: { ...en.filters, ...overrides.filters },
    favorites: { ...en.favorites, ...overrides.favorites },
    detail: { ...en.detail, ...overrides.detail },
    settings: { ...en.settings, ...overrides.settings },
    errors: { ...en.errors, ...overrides.errors },
  }) as TranslationSchema;

export const zh = withFallback({
  tabs: { home: '首页', search: '搜索', favorites: '收藏', settings: '设置' },
  settings: { language: '语言', systemDefault: '跟随系统', redeemCode: '兑换优惠码' },
});

export const hi = withFallback({
  tabs: { home: 'होम', search: 'खोजें', favorites: 'पसंदीदा', settings: 'सेटिंग्स' },
  settings: { language: 'भाषा', systemDefault: 'सिस्टम डिफ़ॉल्ट', redeemCode: 'प्रोमो कोड रिडीम करें' },
});

export const es = withFallback({
  tabs: { home: 'Inicio', search: 'Buscar', favorites: 'Favoritos', settings: 'Ajustes' },
  settings: { language: 'Idioma', systemDefault: 'Predeterminado del sistema', redeemCode: 'Canjear código' },
});

export const ar = withFallback({
  tabs: { home: 'الرئيسية', search: 'بحث', favorites: 'المفضلة', settings: 'الإعدادات' },
  settings: { language: 'اللغة', systemDefault: 'افتراضي النظام', redeemCode: 'استرداد رمز الترويج' },
});

export const fr = withFallback({
  tabs: { home: 'Accueil', search: 'Rechercher', favorites: 'Favoris', settings: 'Réglages' },
  settings: { language: 'Langue', systemDefault: 'Par défaut du système', redeemCode: 'Utiliser un code promo' },
});

export const bn = withFallback({
  tabs: { home: 'হোম', search: 'খুঁজুন', favorites: 'পছন্দের', settings: 'সেটিংস' },
  settings: { language: 'ভাষা', systemDefault: 'সিস্টেম ডিফল্ট', redeemCode: 'প্রোমো কোড রিডিম করুন' },
});

export const pt = withFallback({
  tabs: { home: 'Início', search: 'Buscar', favorites: 'Favoritos', settings: 'Configurações' },
  settings: { language: 'Idioma', systemDefault: 'Padrão do sistema', redeemCode: 'Resgatar código' },
});