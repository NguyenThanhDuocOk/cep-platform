'use client';

import { useTranslations } from 'next-intl';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations();
  return <section className="container loading-panel">
    <h1>{t('errorTitle')}</h1>
    <button className="button button-primary" onClick={reset}>{t('retry')}</button>
  </section>;
}
