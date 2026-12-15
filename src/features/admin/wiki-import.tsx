'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/config';
import { downloadFile } from './wiki-translations';
import { importColumns, safeCsv, type ImportItem } from './wiki-import-columns';
import { WikiContentSummary } from './wiki-content-preview';
import type { References } from './wiki-model';

type Result = { slug: string; status: string; code?: string };
export function WikiImport({ locale }: { locale: Locale }) {
  const t = useTranslations('wikiV1');
  const ux = useTranslations('wikiUx');
  const [references, setReferences] = useState<References>({ city: [], province: [], major: [] });
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [columns, setColumns] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [items, setItems] = useState<ImportItem[]>([]);
  const [batchHash, setBatchHash] = useState('');
  const [updates, setUpdates] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const preview = () =>
    start(async () => {
      if (!file) return;
      setError('');
      setConfirmed(false);
      setResults([]);
      const body = new FormData();
      body.set('locale', locale);
      body.set('file', file);
      body.set('mapping', JSON.stringify(mapping));
      body.set('allowUpdates', updates ? 'yes' : 'no');
      try {
        const response = await fetch('/api/wiki/import/', { method: 'POST', body });
        const data = await response.json();
        if (!response.ok) throw Error(data.error);
        setItems(data.items);
        setBatchHash(data.batchHash);
        setColumns(data.columns);
        setReferences(data.references ?? { city: [], province: [], major: [] });
      } catch {
        setError('importFailed');
        setItems([]);
      }
    });
  const primaryMapping = [
    'university_slug',
    'city_code',
    'institution_type',
    'name_vi',
    'name_en',
    'name_zh-cn',
  ];
  const mappingField = (name: string) => (
    <label key={name}>
      {name}
      <select
        disabled={pending}
        value={mapping[name] ?? (columns.includes(name) ? name : '')}
        onChange={(event) => {
          setMapping((previous) => ({ ...previous, [name]: event.target.value }));
          setItems([]);
        }}
      >
        <option value="">—</option>
        {columns.map((column) => (
          <option value={column} key={column}>
            {column}
          </option>
        ))}
      </select>
    </label>
  );
  const valid = items.filter((item) => ['create', 'update'].includes(item.action));
  return (
    <details className="admin-panel wiki-section wiki-bulk-import" id="wiki-bulk-import">
      <summary>{t('bulkImport')}</summary>
      <p className="muted">{t('importHint')}</p>
      <p className="muted">{ux('fileLimit')}</p>
      <div className="admin-quick-actions">
        <a
          className="button button-outline"
          download="cep-universities.xlsx"
          href="/api/wiki/import/?format=xlsx"
        >
          {t('excelTemplate')}
        </a>
        <a
          className="button button-outline"
          download="cep-universities.csv"
          href="/api/wiki/import/?format=csv"
        >
          {t('csvTemplate')}
        </a>
      </div>
      <div className="admin-account-form">
        <label>
          {t('chooseImportFile')}
          <input
            type="file"
            accept=".xlsx,.csv"
            disabled={pending}
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setItems([]);
              setColumns([]);
              setMapping({});
              setResults([]);
            }}
          />
        </label>
        <label className="wiki-checks">
          <input
            type="checkbox"
            checked={updates}
            disabled={pending}
            onChange={(event) => {
              setUpdates(event.target.checked);
              setItems([]);
            }}
          />
          {t('allowUpdates')}
        </label>
        {updates && <p className="data-callout">{t('updateWarning')}</p>}
        <button type="button" className="button button-outline" disabled={!file || pending} onClick={preview}>
          {pending ? t('working') : t('previewImport')}
        </button>
        {columns.length > 0 && (
          <details>
            <summary>{t('columnMapping')}</summary>
            <div className="wiki-grid">{primaryMapping.map(mappingField)}</div>
            <details className="wiki-more-mapping">
              <summary>{ux('moreMapping')}</summary>
              <div className="wiki-grid">
                {importColumns.filter((name) => !primaryMapping.includes(name)).map(mappingField)}
              </div>
            </details>
          </details>
        )}
        {error && <p role="alert">{t(error)}</p>}
      </div>
      {items.length > 0 && (
        <>
          <div className="admin-table-scroll">
            <table className="admin-account-table">
              <thead>
                <tr>
                  <th>{t('university')}</th>
                  <th>{t('importAction')}</th>
                  <th>{t('details')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={index}>
                    <td>{item.slug}</td>
                    <td>{t('importActions.' + item.action)}</td>
                    <td>
                      {item.error ?? ''}
                      {item.draft && (
                        <details>
                          <summary>{t('previewContent')}</summary>
                          <WikiContentSummary draft={item.draft} references={references} locale={locale} />
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-account-form">
            <label className="wiki-checks">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              {t('confirmImport', { count: valid.length })}
            </label>
            <button
              type="button"
              className="button button-primary"
              disabled={pending || !confirmed || !valid.length || results.length > 0}
              onClick={() =>
                start(async () => {
                  const body = new FormData();
                  body.set('phase', 'apply');
                  body.set('locale', locale);
                  body.set('batchHash', batchHash);
                  body.set('items', JSON.stringify(valid));
                  body.set('confirmed', 'yes');
                  body.set('allowUpdates', updates ? 'yes' : 'no');
                  try {
                    const response = await fetch('/api/wiki/import/', { method: 'POST', body });
                    const data = await response.json();
                    if (!response.ok) {
                      setError(data.error === 'unavailable' ? 'importUnavailable' : 'importFailed');
                      return;
                    }
                    setResults(data.results);
                    router.refresh();
                  } catch {
                    setError('importFailed');
                  }
                })
              }
            >
              {pending ? t('working') : t('applyImport')}
            </button>
            <button
              type="button"
              className="button button-outline"
              onClick={() => {
                const report = [
                  ['university_slug', 'status', 'error'],
                  ...items.map((item) => [item.slug, item.action, item.error ?? '']),
                  ...results.map((row) => [row.slug, row.status, row.code ?? '']),
                ];
                downloadFile(
                  'wiki-import-results.csv',
                  '\uFEFF' + report.map((row) => row.map(safeCsv).join(',')).join('\r\n'),
                  'text/csv;charset=utf-8'
                );
              }}
            >
              {t('downloadReport')}
            </button>
          </div>
        </>
      )}
      {!!results.length && (
        <ul className="admin-activity-list" role="status">
          {results.map((row, index) => (
            <li key={index}>
              {row.slug} · {t('importActions.' + row.status)} {row.code ?? ''}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
