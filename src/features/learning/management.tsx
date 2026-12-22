import { getTranslations } from 'next-intl/server';
import { readUserContext } from '@/features/auth/session';
import type { Locale } from '@/i18n/config';
import { ArchiveDraft, DraftForm, SubmitDraft, Review } from './editor';
import { lessonFields, mediaKinds, mediaTypes, type Lesson } from './model';
import { mediaUrls } from './repository';
import { GradingQueue } from './activity';
import { LessonMedia } from './lesson-media';
import './learning.css';

export async function LearningManagement({ locale }: { locale: Locale }) {
  const t = await getTranslations('study');
  const ctx = await readUserContext();
  if (!ctx) return <p role="alert">{t('unavailable')}</p>;
  const { data, error } = await ctx.client.from('learning_lessons').select(lessonFields+',author_id,draft_version')
    .neq('status','archived').order('created_at',{ascending:false}).returns<(Lesson & {author_id:string; draft_version:number})[]>();
  if (error) return <p role="alert">{t('unavailable')}</p>;
  const edit = ctx.permissions.includes('learning.edit');
  const publish = ctx.permissions.includes('learning.publish');
  return <>
    {publish && <GradingQueue/>}
    {edit && <details className="lesson-card"><summary>{t('new')}</summary><DraftForm/></details>}
    {data.length === 0 && <p>{t('empty')}</p>}
    {await Promise.all(data.map(async lesson => {
      const own = ctx.user.id === lesson.author_id;
      const drafting = edit && own && lesson.status === 'draft';
      const uploads = drafting ? await ctx.client.storage.from('learning').list(lesson.id) : null;
      const existing = mediaKinds.filter(kind => uploads?.data?.some(file => file.name === mediaTypes[kind].name));
      const urls = await mediaUrls(ctx.client,lesson).catch(() => null);
      return <article key={lesson.id} className="lesson-card">
        <small>{lesson.track.toUpperCase()} · {lesson.language} · {t(lesson.status)}</small>
        <h2>{lesson.title}</h2><p>{lesson.objective}</p><p className="lesson-text">{lesson.body}</p>
        <p>{t('source')} · {lesson.source}</p>
        {drafting && <details><summary>{t('editDraft')}</summary>
          <DraftForm original={lesson} version={lesson.draft_version}/>
        </details>}
        {urls ? <LessonMedia urls={urls} pdf={t('pdf')}/> : <p role="alert">{t('unavailable')}</p>}
        {drafting && (uploads?.error ? <p role="alert">{t('unavailable')}</p>
          : <SubmitDraft id={lesson.id} locale={locale} existing={existing}/>)}
        {drafting && <ArchiveDraft id={lesson.id}/>}
        {publish && !own && lesson.status==='review' && urls && <Review id={lesson.id} locale={locale}/>}
        {edit && lesson.status==='published' && <details><summary>{t('revise')}</summary><DraftForm original={lesson}/></details>}
      </article>;
    }))}
  </>;
}
