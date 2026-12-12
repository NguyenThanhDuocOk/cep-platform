'use client';
import { useState, useTransition } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/config';
import type { Row } from './wiki-model';
export function WikiMediaUpload({
  locale,
  revision,
  row,
  sourceUrl,
  change,
}: {
  locale: Locale;
  revision?: string;
  row: Row;
  sourceUrl: string;
  change: (row: Row) => void;
}) {
  const t = useTranslations('wikiV1');
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  return (
    <div className="admin-account-form">
      {typeof row.asset_url === 'string' && row.asset_url && (
        <Image
          unoptimized
          src={row.asset_url}
          alt=""
          width={320}
          height={200}
          style={{ objectFit: 'contain', maxWidth: '100%', height: 'auto' }}
        />
      )}
      {!revision ? (
        <p className="muted">{t('saveBeforeUpload')}</p>
      ) : (
        <>
          <label className="wiki-checks">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            {t('confirmImageRights')}
          </label>
          <label>
            {pending ? t('working') : t('uploadImage')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={pending || !confirmed || !row.usage_rights || !row.attribution || !sourceUrl}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                start(async () => {
                  const body = new FormData();
                  body.set('locale', locale);
                  body.set('revision', revision);
                  body.set('file', file);
                  body.set('usage_rights', String(row.usage_rights));
                  body.set('attribution', String(row.attribution));
                  body.set('source_url', sourceUrl);
                  body.set('rights_confirmed', 'yes');
                  try {
                    const response = await fetch('/api/wiki/media/upload/', { method: 'POST', body });
                    const data = await response.json();
                    if (!response.ok) {
                      setError(data.error === 'unavailable' ? 'mediaUnavailable' : 'mediaFailed');
                      return;
                    }
                    change({ ...row, ...data });
                    setError('');
                  } catch {
                    setError('mediaFailed');
                  }
                });
              }}
            />
          </label>
          <small className="muted">{t('uploadHint')}</small>
        </>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </div>
  );
}
