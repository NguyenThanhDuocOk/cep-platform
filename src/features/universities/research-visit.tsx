'use client';
import { useEffect } from 'react';
import { useSite } from '@/components/layout/site-providers';
export function ResearchVisit({ slug }: { slug: string }) {
  const { signedIn } = useSite();
  useEffect(() => {
    if (!signedIn) return;
    void fetch('/api/universities/saved/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, operation: 'visit' }),
    }).catch(() => {});
  }, [slug, signedIn]);
  return null;
}
