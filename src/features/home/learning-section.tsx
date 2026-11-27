import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BookOpen, Headset, Layers, ListChecks } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { localPath, type Locale } from '@/i18n/config';

export const learningTracks = [
  { id: 'hsk', label: 'HSK', icon: BookOpen, description: 'learningHsk' },
  { id: 'hskk', label: 'HSKK', icon: Headset, description: 'learningHskk' },
  { id: 'csca', label: 'CSCA', icon: Layers, description: 'learningCsca' },
  { id: 'ielts', label: 'IELTS', icon: ListChecks, description: 'learningIelts' },
] as const;

export async function LearningSection({ locale, preview = false }: { locale: Locale; preview?: boolean }) {
  const t = await getTranslations();
  const Heading = preview ? 'h1' : 'h2';
  const learningPath = localPath(locale, '/learning');
  const label = preview ? t('learningTracks') : t('learningExplore');
  const action = <>{label}<ArrowRight size={18} aria-hidden="true" /></>;

  return <section className="learning-section" id="hoc-tap" aria-labelledby="learning-heading">
    <div className="learning-copy">
      <p className="learning-brand"><BookOpen size={25} aria-hidden="true" />CEP Learning</p>
      <Heading id="learning-heading">{t('learningHeadline')}</Heading>
      <p>{t('learningIntro')}</p>
      {preview
        ? <a className="button editorial-cta" href="#chuong-trinh">{action}</a>
        : <Link className="button editorial-cta" href={learningPath}>{action}</Link>}
    </div>
    <div className="learning-photo">
      <Image src="/images/editorial/learning-student.webp" alt={t('learningImage')} fill sizes="(max-width: 759px) 94vw, 40vw" />
    </div>
    <ul className="learning-links" aria-label={t('learningTracks')}>
      {learningTracks.map(({ id, label: track, icon: Icon }) => (
        <li key={id}>
          {preview
            ? <a href={'#' + id}><Icon size={29} aria-hidden="true" />{track}</a>
            : <Link href={learningPath + '#' + id}><Icon size={29} aria-hidden="true" />{track}</Link>}
        </li>
      ))}
    </ul>
  </section>;
}
