import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/config';
import { readUserContext } from '@/features/auth/session';
import { getCardsBySlugs } from '@/features/universities/repository';
import { SavedUniversities } from './saved-universities';
export async function MemberResearch({ locale }: { locale: Locale }) {
  const [session, t] = await Promise.all([
    readUserContext(),
    getTranslations({ locale, namespace: 'wikiV1' }),
  ]);
  if (!session) return null;
  const saved = await session.client.rpc('wiki_saved_universities');
  if (saved.error)
    return (
      <section className="portal-card">
        <h2>{t('savedUniversities')}</h2>
        <p role="status">{t('savedFailed')}</p>
      </section>
    );
  const selected = new Set<string>(
    [...saved.data.saved, ...saved.data.recent].map((item: { slug: string }) => item.slug)
  );
  const schools = await getCardsBySlugs([...selected]);
  return <SavedUniversities locale={locale} schools={schools} />;
}
