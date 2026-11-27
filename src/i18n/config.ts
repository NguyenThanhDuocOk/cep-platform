export const locales = ['vi', 'en', 'zh-cn'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'vi';

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function localPath(locale: Locale, path = '') {
  return `/${locale}${path}/`;
}
