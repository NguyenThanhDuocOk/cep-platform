import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { Course } from '@/features/learning/course';
import { isTrack } from '@/features/learning/model';
import { isLocale } from '@/i18n/config';

export const dynamic = 'force-dynamic';
export default async function CoursePage({ params }: {
  params: Promise<{ locale: string; track: string; lesson?: string[] }>;
}) {
  const { locale, track, lesson } = await params;
  if (!isLocale(locale) || !isTrack(track) || (lesson && lesson.length > 1)) notFound();
  setRequestLocale(locale);
  return <Course locale={locale} track={track} id={lesson?.[0]}/>;
}
