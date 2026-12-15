'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { locales, type Locale } from '@/i18n/config';
import { sections, type Draft } from './wiki-model';
import {
  applyTranslationFile,
  staleTranslations,
  translationSegments,
  type TranslationFile,
} from './wiki-translations-model';
import { generateWikiTranslations } from './wiki-translations-actions';

export function downloadFile(name: string, content: string | Blob, type = 'application/json') {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function WikiTranslations({
  locale,
  draft,
  editable,
  change,
  available = false,
}: {
  locale: Locale;
  draft: Draft;
  editable: boolean;
  change: (draft: Draft) => void;
  available?: boolean;
}) {
  const t = useTranslations('wikiV1');
  const fields = useTranslations('wikiCms');
  const ux = useTranslations('wikiUx');
  const [source, setSource] = useState<Locale>('vi');
  const [target, setTarget] = useState<Locale>('en');
  const [section, setSection] = useState('all');
  const [overwrite, setOverwrite] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [preview, setPreview] = useState<TranslationFile | null>(null);
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState({ stale: 0, unreviewed: 0 });
  const [pending, start] = useTransition();
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let current = true;
    void staleTranslations(draft).then((next) => {
      if (current) setStatus(next);
    });
    return () => {
      current = false;
    };
  }, [draft]);
  const segments = () => translationSegments(draft, source, target, section, overwrite);
  const receive = async (file: File) => {
    try {
      if (file.size > 2000000) throw Error();
      const value = JSON.parse(await file.text()) as TranslationFile;
      await applyTranslationFile(draft, value, true, false);
      setPreview(value);
      setReviewed(false);
      setNotice('');
    } catch {
      setNotice('invalid');
    }
  };
  return (
    <details className="admin-panel wiki-section" open>
      <summary>{t('translations')}</summary>
      <p className="muted">{ux('translationStep')}</p>
      {!available && <p className="data-callout">{ux('translationUnavailable')}</p>}
      <p role="status">{t('translationStatus', status)}</p>
      {editable && (
        <div className="admin-account-form">
          <div className="wiki-grid">
            <label>
              {t('sourceLanguage')}
              <select
                value={source}
                onChange={(event) => {
                  setSource(event.target.value as Locale);
                  setPreview(null);
                }}
              >
                {locales.map((value) => (
                  <option key={value} value={value}>
                    {value.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('targetLanguage')}
              <select
                value={target}
                onChange={(event) => {
                  setTarget(event.target.value as Locale);
                  setPreview(null);
                }}
              >
                {locales.map((value) => (
                  <option key={value} value={value}>
                    {value.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('section')}
              <select
                value={section}
                onChange={(event) => {
                  setSection(event.target.value);
                  setPreview(null);
                }}
              >
                <option value="all">{t('all')}</option>
                <option value="overview">{fields('section.overview')}</option>
                {sections.map((value) => (
                  <option value={value.key} key={value.key}>
                    {fields(`section.${value.key}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="wiki-checks">
            <input
              type="checkbox"
              checked={overwrite}
              onChange={(event) => setOverwrite(event.target.checked)}
            />
            {t('overwrite')}
          </label>
          <div className="admin-quick-actions">
            <button
              type="button"
              className="button button-outline"
              disabled={!available || pending || source === target}
              onClick={() =>
                start(async () => {
                  if (overwrite && !window.confirm(t('overwriteConfirm'))) return;
                  const response = await generateWikiTranslations(locale, source, target, segments());
                  if (response.status === 'ready') {
                    setPreview(response.file);
                    setReviewed(false);
                    setNotice('');
                  } else setNotice(response.status);
                })
              }
            >
              {pending ? t('working') : t('translate')}
            </button>
            <button
              type="button"
              className="button button-outline"
              disabled={source === target}
              onClick={() => {
                const file: TranslationFile = {
                  format: 'cep-wiki-translations-v1',
                  source,
                  target,
                  segments: segments().map((item) => ({
                    ...item,
                    translated: item.current || (item.preserve ? item.source : ''),
                  })),
                };
                downloadFile('wiki-translations.json', JSON.stringify(file, null, 2));
              }}
            >
              {t('exportTranslations')}
            </button>
            <button type="button" className="button button-outline" onClick={() => picker.current?.click()}>
              {t('importTranslations')}
            </button>
            <input
              ref={picker}
              type="file"
              hidden
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void receive(file);
                event.target.value = '';
              }}
            />
          </div>
          {notice && <p role="alert">{t(`translationResult.${notice}`)}</p>}
          {preview && (
            <fieldset className="wiki-row">
              <legend>{t('previewTranslations')}</legend>
              {preview.segments.map((item, index) => (
                <label key={item.key}>
                  {fields('section.' + (item.section || item.key.split('.')[0]))} ·{' '}
                  {fields('field.' + (item.field || item.key.split('.').at(-2)))}
                  <small className="muted" lang={preview.source}>
                    {item.source}
                  </small>
                  <textarea
                    value={item.translated}
                    readOnly={item.preserve}
                    lang={preview.target}
                    rows={2}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPreview(
                        (previous) =>
                          previous && {
                            ...previous,
                            segments: previous.segments.map((row, i) =>
                              i === index ? { ...row, translated: value } : row
                            ),
                          }
                      );
                    }}
                  />
                </label>
              ))}
              <label className="wiki-checks">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(event) => setReviewed(event.target.checked)}
                />
                {t('reviewTranslations')}
              </label>
              <button
                type="button"
                className="button button-primary"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    try {
                      const replacing = preview.segments.some((item) => item.current);
                      if (replacing && !window.confirm(t('overwriteConfirm'))) return;
                      change(await applyTranslationFile(draft, preview, overwrite || replacing, reviewed));
                      setPreview(null);
                      setNotice('applied');
                    } catch {
                      setNotice('invalid');
                    }
                  })
                }
              >
                {t('applyTranslations')}
              </button>
            </fieldset>
          )}
        </div>
      )}
    </details>
  );
}
