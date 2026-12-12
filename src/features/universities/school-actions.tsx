'use client';

import { Bookmark, GitCompareArrows } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSite } from '@/components/layout/site-providers';

export function SchoolActions({ slug, variant }: { slug: string; variant: 'favorite' | 'compare' | 'both' }) {
  const t = useTranslations();
  const { favorites, compared, toggleFavorite, toggleCompare, saving } = useSite();
  const isSaved = favorites.includes(slug);
  const isCompared = compared.includes(slug);
  const compareLabel = t(isCompared ? 'remove' : 'compare');

  return <>
    {variant !== 'compare' && <button type="button" className={variant === 'both' ? 'button button-outline' : 'icon-button school-favorite'}
      disabled={saving} aria-label={t(isSaved ? 'unsave' : 'save')} title={t(isSaved ? 'unsave' : 'save')} aria-pressed={isSaved} onClick={() => toggleFavorite(slug)}>
      <Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} />{variant === 'both' && t(isSaved ? 'unsave' : 'save')}
    </button>}
    {variant !== 'favorite' && <button type="button" className={variant === 'both' ? 'button button-outline' : 'compare-toggle'}
      disabled={saving} aria-pressed={isCompared} onClick={() => toggleCompare(slug)}>
      <GitCompareArrows size={16} />{compareLabel}
    </button>}
  </>;
}
