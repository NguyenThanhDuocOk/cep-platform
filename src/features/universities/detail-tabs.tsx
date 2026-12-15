'use client';

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Expand } from 'lucide-react';
import { Modal } from '@/components/ui/modal';

const subscribeHash=(callback:()=>void)=>{window.addEventListener('hashchange',callback);return()=>window.removeEventListener('hashchange',callback);};
export function DetailTabs({ tabs }: { tabs: { key: string; label: string; content: ReactNode }[] }) {
  const hash=useSyncExternalStore(subscribeHash,()=>window.location.hash,()=> '');
  const active=Math.max(0,tabs.findIndex(tab=>hash==='#wiki-'+tab.key));
  const setActive=(index:number)=>{history.replaceState(history.state,'','#wiki-'+tabs[index].key);window.dispatchEvent(new HashChangeEvent('hashchange'));};
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const destination = {
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    setActive(destination);
    buttons.current[destination]?.focus();
  }

  return (
    <div className="detail-tabs">
      <div className="detail-tablist" role="tablist" aria-label={tabs[0].label}>
        {tabs.map((tab, index) => (
          <button type="button" key={tab.key} ref={(node) => { buttons.current[index] = node; }} role="tab"
            id={id + '-tab-' + index} aria-controls={'wiki-'+tab.key} aria-selected={active === index}
            tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={(event) => onKeyDown(event, index)}>{tab.label}</button>
        ))}
      </div>
      {tabs.map((tab, index) => (
        <div key={tab.key} className="detail-tabpanel" role="tabpanel" id={'wiki-'+tab.key} aria-labelledby={id + '-tab-' + index}
          tabIndex={0} hidden={active !== index}>{tab.content}</div>
      ))}
    </div>
  );
}

export function CampusGallery({ cover, alt, illustrative }: { cover: string; alt: string; illustrative: boolean }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="gallery-thumb" aria-label={t('gallery')} onClick={() => setOpen(true)}>
      <Image src={cover} alt={alt} fill sizes="(max-width: 599px) 100vw, 35vw" />
      <span><Expand size={18} /></span>
    </button>
    {illustrative && <p className="muted">{t('imageSample')}</p>}
    {open && <Modal title={illustrative ? t('imageSample') : alt} onClose={() => setOpen(false)} wide>
      <Image src={cover} alt={alt} width={960} height={640} className="gallery-image" />
    </Modal>}
  </>;
}
