'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { gradeActivity, recordActivity, uploadSpeakingAnswer } from './activity-actions';
import type { Track } from './model';

type Props = { submission: string } | {
  track: Track; lesson: string; attempt: number; completed?: boolean; waiting: boolean;
};

export function ActivityForm(props: Props) {
  const t = useTranslations('study');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [recording, setRecording] = useState(false);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);

  function startRecording() {
    if (!('MediaRecorder' in window) || !navigator.mediaDevices?.getUserMedia) { setFailed(true); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus' : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      if (!mimeType) { stream.getTracks().forEach(track => track.stop()); setFailed(true); return; }
      const next = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      next.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      next.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setAudio(blob); setAudioUrl(URL.createObjectURL(blob)); setRecording(false); setRecorder(null);
      };
      next.start(); setRecorder(next); setRecording(true); setFailed(false);
    }).catch(() => setFailed(true));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form, (event.nativeEvent as SubmitEvent).submitter);
    setBusy(true);
    setFailed(false);
    try {
      if (!('submission' in props) && data.get('action') === 'submit' && audio) {
        const path = await uploadSpeakingAnswer(new File([audio], 'answer.webm', { type: 'audio/webm' }));
        if (!path) throw new Error('Audio upload failed');
        data.set('audioPath', path);
      }
      const ok = 'submission' in props
        ? await gradeActivity(props.submission, data)
        : await recordActivity(props.track, props.lesson, props.attempt, data);
      setFailed(!ok);
      if (ok && data.get('action') === 'submit') { form.reset(); setAudio(null); setAudioUrl(null); }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return <form className="lesson-editor" onSubmit={save}>
    {'submission' in props ? <>
      <label>{t('score')}<input type="number" name="points" min={0} max={100} required/></label>
      <label>{t('feedback')}<textarea name="comments" maxLength={2000} required/></label>
      <button className="button button-primary" disabled={busy}>{t('grade')}</button>
    </> : <>
      <div className="study-actions">
        {props.completed === undefined && <button className="button button-outline" name="action"
          value="start" formNoValidate disabled={busy}>{t('start')}</button>}
        <button className="button button-outline" name="action" value={props.completed ? 'start' : 'complete'}
          formNoValidate disabled={busy}>{t(props.completed ? 'reopen' : 'complete')}</button>
      </div>
      {!props.waiting && <>
        <label>{t('answer')}<textarea name="answer" maxLength={5000} readOnly={busy}/></label>
        <div className="study-recording">
          <p>{t('speakingPrompt')}</p>
          <button type="button" className="button button-outline" onClick={recording ? () => recorder?.stop() : startRecording} disabled={busy}>
            {recording ? t('stopRecording') : t('recordAnswer')}
          </button>
          {audioUrl && <audio controls src={audioUrl} preload="metadata" />}
        </div>
        <button className="button button-primary" name="action" value="submit" disabled={busy}>
          {t(props.attempt ? 'retry' : 'handIn')}
        </button>
      </>}
    </>}
    {busy && <p role="status">{t('working')}</p>}
    {failed && <p role="alert">{t('activityError')}</p>}
  </form>;
}
