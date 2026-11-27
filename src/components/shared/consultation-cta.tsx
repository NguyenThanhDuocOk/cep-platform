'use client';

import { ArrowRight, Headset, MessagesSquare } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSite } from '@/components/layout/site-providers';
import { Button } from '@/components/ui/button';

export function ConsultationCTA({ editorial = false }: { editorial?: boolean }) {
  const t = useTranslations();
  const { openPreview } = useSite();
  if (editorial) return <button type="button" className="service-tile service-consultation" id="tu-van" onClick={() => openPreview('consultation')}>
    <Headset className="service-headset" aria-hidden="true" />
    <span className="service-content"><strong>{t('editorialConsult')}</strong><span>{t('editorialConsultIntro')}</span></span>
    <span className="editorial-arrow"><ArrowRight size={17} aria-hidden="true" /></span>
  </button>;
  return <section className="consultation">
    <div className="consult-icon"><MessagesSquare size={29} /></div>
    <div><h2>{t('consultTitle')}</h2><p>{t('consultIntro')}</p></div>
    <Button onClick={() => openPreview('consultation')}>{t('consultation')}</Button>
  </section>;
}
