'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { gradeActivity, recordActivity } from './activity-actions';
import type { Track } from './model';

type Props = { submission: string } | {
  track: Track; lesson: string; attempt: number; completed?: boolean; waiting: boolean;
};

export function ActivityForm(props: Props) {
  const t = useTranslations('study');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form, (event.nativeEvent as SubmitEvent).submitter);
    setBusy(true);
    setFailed(false);
    try {
      const ok = 'submission' in props
        ? await gradeActivity(props.submission, data)
        : await recordActivity(props.track, props.lesson, props.attempt, data);
      setFailed(!ok);
      if (ok && data.get('action') === 'submit') form.reset();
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
        <label>{t('answer')}<textarea name="answer" maxLength={5000} required readOnly={busy}/></label>
        <button className="button button-primary" name="action" value="submit" disabled={busy}>
          {t(props.attempt ? 'retry' : 'handIn')}
        </button>
      </>}
    </>}
    {busy && <p role="status">{t('working')}</p>}
    {failed && <p role="alert">{t('activityError')}</p>}
  </form>;
}
