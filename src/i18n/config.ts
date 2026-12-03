export const locales = ['vi', 'en', 'zh-cn'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'vi';

export function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

export function localPath(locale: Locale, path = '') {
  return `/${locale}${path}/`;
}

export function isPortalPath(pathname: string) {
  return /^\/(?:vi|en|zh-cn)\/account(?:\/profile)?\/?$/.test(pathname);
}

export const adminSections = ['users', 'roles', 'audit-logs', 'wiki', 'learning', 'cms', 'mentor', 'tracker', 'settings'] as const;
export type AdminSection = (typeof adminSections)[number];

export function isAdminSection(section: string): section is AdminSection {
  return adminSections.some(item => item === section);
}

export function isAdminPath(pathname: string) {
  return /^\/(?:vi|en|zh-cn)\/admin(?:\/|$)/.test(pathname);
}
