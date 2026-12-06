import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/layout/public-layout';
import { localPath, type Locale } from '@/i18n/config';
import { catalog, publicLesson } from './repository';
import { uuid, type Track } from './model';
import { CourseProgress, LessonActivity } from './activity';
import { Sample } from './sample';
import { LessonMedia } from './lesson-media';
import './learning.css';

export async function Course({ locale, track, id }: { locale: Locale; track: Track; id?: string }) {
  const t = await getTranslations('study');
  const path = localPath(locale, '/learning/' + track);
  const name = track.toUpperCase();
  const crumbs = [{label:'CEP Learning', href: localPath(locale,'/learning')}, {label:name, href:path}];
  if (id && id !== 'sample' && !uuid.test(id)) notFound();
  const result = id && id !== 'sample' ? await publicLesson(track,id).catch(() => undefined) : undefined;
  if (result === null) notFound();
  const rows = !id ? await catalog(track).catch(() => null) : null;
  return <div className="container learning-course">
    <Breadcrumb items={id ? [...crumbs,{label:id === 'sample' ? t('sample') : result?.lesson.title || t('lesson')}] : [crumbs[0],{label:name}]} />
    {id === 'sample' ? <Sample track={track}/> : id ? result ? <article className="lesson-card" lang={result.lesson.language}>
      <h1>{result.lesson.title}</h1>
      {result.lesson.language !== locale && <small lang={locale}>{t('language')} · {result.lesson.language}</small>}
      <p>{result.lesson.objective}</p>
      <LessonMedia urls={result.urls} pdf={t('pdf')}/><p className="lesson-text">{result.lesson.body}</p>
      <small>{t('source')} · {result.lesson.source}</small>
    </article> : <p role="alert">{t('unavailable')}</p> : <>
      <h1>{name}</h1>
      {rows && <CourseProgress track={track} path={path} keys={['sample', ...rows.map(row => row.id)]}/>}
      <h2>{t('outline')}</h2>
      <div className="lesson-card"><h3>{t('sample')}</h3>
        <Link href={path+'sample/'}>{t(`samples.${track}.title`)}</Link></div>
      {rows === null ? <p role="status">{t('unavailable')}</p> : rows.length === 0 ? <p>{t('empty')}</p> :
        [...new Set(rows.map(row => row.chapter))].map(chapter => <section className="lesson-card" key={chapter}>
          <h3>{chapter}</h3><ul>{rows.filter(row => row.chapter === chapter).map(row =>
            <li key={row.id}><Link href={path+row.id+'/'} lang={row.language}>{row.title}</Link> · {row.language}</li>)}</ul>
        </section>)}
    </>}
    {id && (id === 'sample' || result) && <LessonActivity key={track + id} locale={locale} track={track} lesson={id}/>}
    {id && <Link href={path}>{t('outline')}</Link>}
  </div>;
}
