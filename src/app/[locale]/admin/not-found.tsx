'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { defaultLocale, isLocale, localPath } from '@/i18n/config';

export default function AdminNotFound() {
  const locale = useLocale();
  const t = useTranslations('admin');
  return <main className="container loading-panel">
    <h1>{t('routeUnavailable')}</h1>
    <Link className="button button-outline" href={localPath(isLocale(locale) ? locale : defaultLocale, '/account')}>
      {t('memberPortal')}
    </Link>
  </main>;
}
