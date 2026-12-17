'use client';

import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/config';
import { label, type Row } from './wiki-model';

export function WikiMediaLibrary({ locale, revision, expected, dirty, blocked, images, sources, begin, end, attached }: {
  locale: Locale; revision: string | null; expected: string | null; dirty: boolean; blocked: boolean;
  images: Row[]; sources: Row[]; begin: () => boolean; end: () => void;
  attached: (row: Row, updatedAt: string) => void;
}) {
  const t = useTranslations('wikiManage');
  const wiki = useTranslations('wikiCms');
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState('gallery');
  const [replacement, setReplacement] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [rights, setRights] = useState('owned');
  const [attribution, setAttribution] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ message: string; error?: boolean }>();
  const source = sources.find(row => row.id === sourceId);
  const existing = images.filter(row => row.kind === kind || (kind === 'cover' && row.kind === 'wide_cover'));
  const replace = kind === 'gallery' ? replacement : existing[0]?.id ?? '';
  const ready = !!(revision && expected && !dirty && !blocked && source?.url && attribution.trim() && confirmed && !pending);

  async function upload(files: File[]) {
    if (!ready || !files.length || !revision || !expected || !source || !begin()) return;
    if ((kind !== 'gallery' || replace) && files.length !== 1) {
      setStatus({ message: t('oneImage'), error: true });
      end();
      return;
    }
    setPending(true);
    setStatus(undefined);
    let timestamp = expected;
    let completed = 0;
    try {
      for (const file of files) {
        const body = new FormData();
        const parameters = {
          locale, revision, expected: timestamp, kind, replace, managed: 'yes',
          source_id: source.id, source_url: String(source.url), usage_rights: rights,
          attribution: attribution.trim(), rights_confirmed: 'yes',
        };
        for (const [key, value] of Object.entries(parameters)) body.set(key, value);
        body.set('file', file);
        const response = await fetch('/api/wiki/media/upload/', { method: 'POST', body });
        if (!response.ok) {
          setStatus({ message: t(response.status === 409 ? 'uploadConflict' : 'uploadFailed', { completed }), error: true });
          return;
        }
        const data = await response.json() as { row: Row; updated_at: string };
        attached(data.row, data.updated_at);
        timestamp = data.updated_at;
        completed++;
      }
      setStatus({ message: t('uploadDone', { completed }) });
    } catch {
      setStatus({ message: t('uploadFailed', { completed }), error: true });
    } finally {
      setPending(false);
      end();
    }
  }

  return <div className="wiki-media-library">
    <h3>{t('localImages')}</h3>
    {(!revision || dirty) && <p className="muted">{t('saveForImages')}</p>}
    <fieldset disabled={!revision || dirty || pending || blocked}>
      <div className="wiki-grid">
        <label>{wiki('field.kind')}<select value={kind} onChange={event => {setKind(event.target.value);setReplacement('');}}>
          {['logo','cover','gallery'].map(value => <option key={value} value={value}>{wiki(`option.${value}`)}</option>)}
        </select></label>
        {kind === 'gallery' && existing.length > 0 && <label>{t('replaceImage')}<select value={replacement} onChange={event => setReplacement(event.target.value)}>
          <option value="">{t('addImage')}</option>
          {existing.map((row,index) => <option key={row.id} value={row.id}>{label(row.alt_text, locale) || `${wiki('section.university_media')} ${index+1}`}</option>)}
        </select></label>}
        <label>{wiki('field.source_id')}<select value={sourceId} onChange={event => setSourceId(event.target.value)}>
          <option value="">{wiki('select')}</option>
          {sources.map(row => <option key={row.id} value={row.id}>{label(row.title, locale) || String(row.url)}</option>)}
        </select></label>
        <label>{wiki('field.attribution')}<input value={attribution} maxLength={1000} onChange={event => setAttribution(event.target.value)} /></label>
        <label>{wiki('field.usage_rights')}<select value={rights} onChange={event => setRights(event.target.value)}>
          {['owned','licensed','permission','public_domain'].map(value => <option key={value} value={value}>{wiki(`option.${value}`)}</option>)}
        </select></label>
      </div>
      <label className="wiki-checks"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />{t('confirmRights')}</label>
      <button type="button" className="button button-outline wiki-dropzone" disabled={!ready}
        onClick={() => input.current?.click()} onDragOver={event => event.preventDefault()}
        onDrop={event => {event.preventDefault();void upload(Array.from(event.dataTransfer.files));}}>
        <Upload size={18} aria-hidden="true" />{t(pending ? 'uploading' : replace ? 'dropReplace' : 'dropImages')}
      </button>
      <input hidden ref={input} aria-label={t('localImages')} type="file" accept="image/jpeg,image/png,image/webp"
        multiple={kind === 'gallery' && !replace} onChange={event => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          void upload(files);
        }} />
    </fieldset>
    <p className="muted">{t('uploadHint')}</p>
    {status && <p className={status.error ? 'data-callout' : 'muted'} role={status.error ? 'alert' : 'status'}>{status.message}</p>}
  </div>;
}
