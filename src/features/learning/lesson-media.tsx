import type { Media } from './model';

export function LessonMedia({ urls, pdf }: { urls: Partial<Record<Media,string>>; pdf: string }) {
  return <div className="lesson-media">
    {urls.video && <video controls preload="metadata" src={urls.video} playsInline />}
    {urls.audio && <audio controls preload="metadata" src={urls.audio} />}
    {urls.pdf && <a className="button button-outline" href={urls.pdf}>{pdf}</a>}
  </div>;
}
