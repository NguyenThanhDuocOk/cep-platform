'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { locales, type Locale } from '@/i18n/config';
import { archiveDraft, saveDraft, transition, uploadTicket } from './actions';
import { mediaKinds, mediaTypes, tracks, type Media, type Lesson } from './model';

export function DraftForm({ original, version }: { original?: Lesson; version?: number }) {
  const t = useTranslations('study');
  const router = useRouter();
  const [message,setMessage] = useState<'failed' | 'outdated' | 'saved' | null>(null);
  const [editingVersion, setEditingVersion] = useState(version);
  const [busy,setBusy] = useState(false);
  return <form className="lesson-editor" onSubmit={async event => {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    try {
      const draft = original && editingVersion !== undefined ? { id: original.id, version: editingVersion } : undefined;
      const result = await saveDraft(new FormData(form), draft);
      if (result !== true) {
        setMessage(result === 'outdated' ? 'outdated' : 'failed');
        return;
      }
      if (draft) setEditingVersion(draft.version + 1);
      else form.reset();
      setMessage('saved');
      router.refresh();
    } catch { setMessage('failed'); } finally { setBusy(false); }
  }}>
    <input type="hidden" name="previous" value={original?.id || ''}/>
    <label>{t('track')}<select name="track" defaultValue={original?.track}>{(original ? [original.track] : tracks).map(v => <option key={v} value={v}>{v.toUpperCase()}</option>)}</select></label>
    <label>{t('language')}<select name="language" defaultValue={original?.language}>{(original ? [original.language] : locales).map(v => <option key={v}>{v}</option>)}</select></label>
    {(['chapter','title','objective','source'] as const).map((key,i) => <label key={key}>{t(key)}
      <input name={key} defaultValue={original?.[key]} maxLength={[120,180,600,500][i]} required/></label>)}
    <label>{t('body')}<textarea name="body" defaultValue={original?.body} maxLength={16000} required/></label>
    <button disabled={busy} className="button button-primary">{t('save')}</button>
    {message && <p role={message === 'saved' ? 'status' : 'alert'}>{t(message)}</p>}
  </form>;
}

export function SubmitDraft({ id, locale, existing }: { id: string; locale: Locale; existing: Media[] }) {
  const t = useTranslations('study');
  const router = useRouter();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const [uploaded,setUploaded] = useState<Media[]>(existing);
  const [progress,setProgress] = useState(0);
  return <form className="lesson-editor" onSubmit={async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const files = [...uploaded];
    setBusy(true); setError(false);
    try {
      for (const kind of mediaKinds) {
        const file = form.get(kind);
        if (!(file instanceof File) || !file.size || files.includes(kind)) continue;
        if (file.size > 50*1024*1024 || !await matchesFormat(file,kind)) throw new Error();
        const ticket = await uploadTicket(id,kind);
        if (!ticket) throw new Error();
        setProgress(0);
        await sendFile(ticket, file, kind, setProgress);
        files.push(kind); setUploaded([...files]);
      }
      if (!await transition(locale,id,'submit',files)) throw new Error();
      router.refresh();
    } catch { setError(true); } finally { setBusy(false); }
  }}>
    <p>{t('uploadHint')}</p>
    {mediaKinds.map(kind => <label key={kind}>{t(kind)}{uploaded.includes(kind) ? ' ✓' :
      <input type="file" name={kind} accept={mediaTypes[kind].mime} disabled={busy}/>}</label>)}
    <button disabled={busy} className="button button-primary">{t(busy ? 'working' : 'submit')}</button>
    {busy && <progress aria-label={t('working')} max={100} value={progress}/>}
    {error && <p role="alert">{t('failed')}</p>}
  </form>;
}

async function matchesFormat(file: File, kind: Media) {
  const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  if (kind === 'pdf') return header.startsWith('%PDF-');
  if (kind === 'video') return header.slice(4,8) === 'ftyp';
  return header.startsWith('ID3') || (bytes[0] === 255 && (bytes[1] & 224) === 224);
}

function sendFile(url: string, file: File, kind: Media, progress: (percent: number) => void) {
  return new Promise<void>((resolve,reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT',url);
    request.setRequestHeader('Content-Type',mediaTypes[kind].mime);
    request.setRequestHeader('apikey',process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '');
    request.upload.onprogress = event => {
      if (event.lengthComputable) progress(Math.round(event.loaded * 100 / event.total));
    };
    request.onerror = () => reject(new Error('Upload failed'));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error('Upload failed'));
    };
    request.send(file);
  });
}

export function ArchiveDraft({ id }: { id: string }) {
  const t = useTranslations('study');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return <>
    <button type="button" className="button button-outline" disabled={busy}
      onClick={async () => {
        if (!window.confirm(t('archiveConfirm'))) return;
        setBusy(true); setFailed(false);
        try { if (!await archiveDraft(id)) setFailed(true); else router.refresh(); }
        catch { setFailed(true); } finally { setBusy(false); }
      }}>{t('archiveDraft')}</button>
    {failed && <p role="alert">{t('failed')}</p>}
  </>;
}

export function Review({ id, locale }: { id: string; locale: Locale }) {
  const t = useTranslations('study');
  const router = useRouter();
  const [busy,setBusy] = useState(false), [error,setError] = useState(false);
  return <div>{(['publish','reject'] as const).map(operation =>
    <button key={operation} className="button button-outline" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const ok = await transition(locale,id,operation);
        setError(!ok);
        if (ok) router.refresh();
      } catch { setError(true); } finally { setBusy(false); }
    }}>{t(operation)}</button>)}{error && <p role="alert">{t('failed')}</p>}</div>;
}
