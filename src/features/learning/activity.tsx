import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { readUserContext } from '@/features/auth/session';
import { localPath, type Locale } from '@/i18n/config';
import { ActivityForm } from './activity-form';
import type { Track } from './model';
import './learning.css';

type Attempt = {
  id: string; track: Track; lesson_key: string; attempt: number; answer: string; audio_path?: string | null;
  submitted_at: string; score: number | null; feedback: string | null;
};

type RenderAttempt = Attempt & { title?: string; body?: string | null; audio_url?: string | null };

const attemptFields = 'id,track,lesson_key,attempt,answer,audio_path,submitted_at,score,feedback';

async function AttemptHistory({ items, locale }: { items: RenderAttempt[]; locale: Locale }) {
  const t = await getTranslations('study');
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  return <div className="study-history">{items.map(item =>
    <details key={item.id}>
      <summary>{item.track.toUpperCase()} · {t('attempt', { number: item.attempt })} · {date.format(new Date(item.submitted_at))}
        {' · '}{item.score === null ? t('waiting') : item.score + '/100'}</summary>
      <p className="lesson-text">{item.answer}</p>
      {item.audio_url && <audio controls preload="metadata" src={item.audio_url} />}
      {item.feedback && <p className="lesson-text"><strong>{t('feedback')}</strong> · {item.feedback}</p>}
    </details>
  )}</div>;
}

export async function LessonActivity({ locale, track, lesson }: { locale: Locale; track: Track; lesson: string }) {
  const t = await getTranslations('study');
  const ctx = await readUserContext();
  if (!ctx) return <Link href={localPath(locale, '/login')}>{t('signIn')}</Link>;
  if (!ctx.permissions.includes('learning.study')) return null;
  const [progress, attempts] = await Promise.all([
    ctx.client.from('learning_progress').select('completed').eq('track', track).eq('lesson_key', lesson).maybeSingle(),
    ctx.client.from('learning_attempts').select(attemptFields).eq('track', track).eq('lesson_key', lesson)
      .order('attempt', { ascending: false }).returns<Attempt[]>(),
  ]);
  if (progress.error || attempts.error) return <p role="alert">{t('activityUnavailable')}</p>;
  const latest = attempts.data[0];
  const completed = progress.data?.completed;
  const renderAttempts = await Promise.all(attempts.data.map(async item => ({
    ...item,
    audio_url: item.audio_path
      ? (await ctx.client.storage.from('learning').createSignedUrl(item.audio_path, 3600)).data?.signedUrl ?? null
      : null,
  })));
  return <section className="lesson-card">
    <h2>{t('myWork')}</h2>
    <p role="status">{completed === undefined ? t('newLesson') : t(completed ? 'done' : 'inProgress')}
      {latest && ' · ' + (latest.score === null ? t('waiting') : latest.score + '/100')}</p>
    <ActivityForm track={track} lesson={lesson} attempt={latest?.attempt ?? 0}
      completed={completed} waiting={latest?.score === null}/>
    <AttemptHistory items={renderAttempts} locale={locale}/>
  </section>;
}

export async function CourseProgress({ track, keys, path }: { track: Track; keys: string[]; path: string }) {
  const ctx = await readUserContext();
  if (!ctx?.permissions.includes('learning.study')) return null;
  const t = await getTranslations('study');
  const { data, error } = await ctx.client.from('learning_progress').select('lesson_key,completed')
    .eq('track', track).order('updated_at', { ascending: false });
  if (error) return <p role="alert">{t('activityUnavailable')}</p>;
  const active = data.filter(row => keys.includes(row.lesson_key));
  const done = active.filter(row => row.completed).length;
  const next = active.find(row => !row.completed)?.lesson_key ?? keys.find(key => !active.some(row => row.lesson_key === key));
  return <section className="lesson-card">
    <h2>{t('progress', { done, total: keys.length })}</h2>
    <progress aria-label={t('myWork')} max={keys.length} value={done}/>
    {next && <p><Link href={path + next + '/'}>{t('continue')}</Link></p>}
  </section>;
}

export async function RecentWork({ locale }: { locale: Locale }) {
  const ctx = await readUserContext();
  if (!ctx?.permissions.includes('learning.study')) return null;
  const t = await getTranslations('study');
  const { data, error } = await ctx.client.from('learning_attempts')
    .select(attemptFields + ',learning_progress(title)').order('submitted_at', { ascending: false })
    .limit(10).returns<(Attempt & { learning_progress: { title: string } })[]>();
  return <section className="portal-card">
    <h2>{t('recent')}</h2>
    {error ? <p role="alert">{t('activityUnavailable')}</p> : data.length === 0 ? <p>{t('noWork')}</p> :
      data.map(item => <div key={item.id}>
        <Link href={localPath(locale, '/learning/' + item.track)}>
          {item.learning_progress.title || t(`samples.${item.track}.title`)}
        </Link>
        <AttemptHistory items={[item]} locale={locale}/>
      </div>)}
  </section>;
}

export async function LearningOverview({ locale }: { locale: Locale }) {
  const ctx = await readUserContext();
  if (!ctx?.permissions.includes('learning.study')) return null;
  const t = await getTranslations('study');
  const { data, error } = await ctx.client.from('learning_progress').select('track,completed');
  if (error) return <p role="alert">{t('activityUnavailable')}</p>;
  return <section className="learning-progress-overview" aria-labelledby="learning-progress-title">
    <h2 id="learning-progress-title">{t('overview')}</h2>
    <div className="learning-progress-grid">
      {(['hsk','hskk','csca','ielts'] as const).map(track => {
        const rows = data.filter(row => row.track === track);
        const done = rows.filter(row => row.completed).length;
        return <Link className="lesson-card" key={track} href={localPath(locale, '/learning/' + track)}>
          <strong>{track.toUpperCase()}</strong><span>{t('progress', { done, total: Math.max(rows.length, 1) })}</span>
        </Link>;
      })}
    </div>
  </section>;
}

export async function LearnerStats() {
  const ctx = await readUserContext();
  if (!ctx?.permissions.includes('learning.study')) return null;
  const t = await getTranslations('study');
  const { data, error } = await ctx.client.from('learning_learner_stats').select('xp,streak_days').maybeSingle();
  if (error) return null;
  return <div className="learner-stats" aria-label={t('stats')}>
    <span><strong>{data?.xp ?? 0}</strong> {t('xp')}</span>
    <span><strong>{data?.streak_days ?? 0}</strong> {t('dayStreak')}</span>
  </div>;
}

export async function GradingQueue() {
  const ctx = await readUserContext();
  if (!ctx?.permissions.includes('learning.publish')) return null;
  const t = await getTranslations('study');
  type Pending = Attempt & { title: string; body: string | null };
  const { data: queue, error } = await ctx.client.rpc('learning_queue');
  if (error || !Array.isArray(queue)) return <p role="alert">{t('activityUnavailable')}</p>;
  const data: RenderAttempt[] = await Promise.all((queue as Pending[]).map(async item => ({
    ...item,
    audio_url: item.audio_path
      ? (await ctx.client.storage.from('learning').createSignedUrl(item.audio_path, 3600)).data?.signedUrl ?? null
      : null,
  })));
  return <details className="lesson-card">
    <summary>{t('queue')}</summary>
    {!data.length && <p>{t('clear')}</p>}
    {data.map(item => <section className="lesson-card" key={item.id}>
      <h3>{item.track.toUpperCase()} · {item.title || t(`samples.${item.track}.title`)}</h3>
      <details><summary>{t('exercise')}</summary>
        <p className="lesson-text">{item.body || t(`samples.${item.track}.prompt`)}</p>
      </details>
      <h4>{t('attempt', { number: item.attempt })}</h4>
      <p className="lesson-text">{item.answer}</p>
      {item.audio_url && <audio controls preload="metadata" src={item.audio_url} />}
      <ActivityForm submission={item.id}/>
    </section>)}
  </details>;
}
