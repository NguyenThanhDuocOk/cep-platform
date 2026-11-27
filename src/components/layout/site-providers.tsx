'use client';

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ThemeProvider } from 'next-themes';
import { useLocale, useTranslations } from 'next-intl';
import { GitCompareArrows, X } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { cities, classifications, degrees, institutionTypes, majors, type University } from '@/features/universities/catalog';
import type { Locale } from '@/i18n/config';

type StoreKey = 'favorites' | 'compare';
const eventName = 'cep:preferences';
const emptyIds: string[] = [];
const memory = new Map<StoreKey, string>();

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(eventName, callback);
  };
}

function read(key: StoreKey) {
  if (memory.has(key)) return memory.get(key) ?? '';
  try { return localStorage.getItem(`cep:${key}`) ?? ''; } catch { return ''; }
}

function write(key: StoreKey, items: string[]) {
  const value = items.join(',');
  try {
    localStorage.setItem(`cep:${key}`, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  window.dispatchEvent(new Event(eventName));
}

function useIds(key: StoreKey) {
  const value = useSyncExternalStore(subscribe, () => read(key), () => '');
  return value ? value.split(',') : emptyIds;
}

type Preferences = {
  favorites: string[];
  compared: string[];
  toggleFavorite: (slug: string) => void;
  toggleCompare: (slug: string) => void;
  openPreview: (mode: 'login' | 'consultation') => void;
};

const SiteContext = createContext<Preferences | null>(null);

export function useSite() {
  const value = useContext(SiteContext);
  if (!value) throw new Error('SiteProviders is missing');
  return value;
}

function toggle(items: string[], slug: string) {
  return items.includes(slug) ? items.filter((item) => item !== slug) : [...items, slug];
}

export function SiteProviders({ children, schools }: { children: ReactNode; schools: University[] }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const favorites = useIds('favorites');
  const storedCompared = useIds('compare');
  const selected = storedCompared.flatMap((slug) => schools.find((school) => school.slug === slug) ?? []).slice(0, 3);
  const compared = selected.map((school) => school.slug);
  const [dialog, setDialog] = useState<'login' | 'consultation' | 'compare' | null>(null);
  const [notice, setNotice] = useState('');

  const rows = [
    { label: t('city'), value: (school: University) => cities[school.city][locale] },
    { label: t('institutionType'), value: (school: University) => institutionTypes[school.institutionType][locale] },
    { label: t('classification'), value: (school: University) => school.classification.map((tag) => classifications[tag][locale]).join(', ') },
    { label: t('degree'), value: (school: University) => school.degree.map((degree) => degrees[degree][locale]).join(', ') },
    { label: t('major'), value: (school: University) => school.major.map((major) => majors[major][locale]).join(', ') },
    { label: t('cost'), value: () => t('notVerified') },
  ];

  return (
    <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem storageKey="cep:theme" disableTransitionOnChange>
      <SiteContext.Provider value={{
        favorites, compared, openPreview: setDialog,
        toggleFavorite: (slug) => write('favorites', toggle(favorites, slug)),
        toggleCompare: (slug) => {
          if (compared.length === 3 && !compared.includes(slug)) {
            setNotice(t('limit'));
            return;
          }
          setNotice('');
          write('compare', toggle(compared, slug));
        },
      }}>
        {children}
        {selected.length > 0 && (
          <aside className="compare-bar" aria-label={t('compare')}>
            <div className="compare-copy">
              <GitCompareArrows size={19} /><strong>{t('selected', { count: selected.length })}</strong>
              {selected.length === 1 && <span>{t('compareHint')}</span>}
              <span className="compare-notice" role="status">{notice}</span>
            </div>
            <button className="button button-primary" disabled={selected.length < 2} onClick={() => setDialog('compare')}>{t('compare')}</button>
            <button className="icon-button" aria-label={t('clear')} title={t('clear')} onClick={() => { setNotice(''); write('compare', []); }}><X size={18} /></button>
          </aside>
        )}
        {dialog === 'compare' && (
          <Modal title={t('compare')} onClose={() => setDialog(null)} wide>
            <p className="data-callout">{t('mockNote')}</p>
            <div className="table-wrap" tabIndex={0} aria-label={t('compare')}>
              <table>
                <thead><tr><th scope="col">{t('quickInfo')}</th>{selected.map((school) => <th scope="col" key={school.slug}>{school.name[locale]}</th>)}</tr></thead>
                <tbody>{rows.map((row) => <tr key={row.label}><th scope="row">{row.label}</th>{selected.map((school) => <td key={school.slug}>{row.value(school) || '—'}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </Modal>
        )}
        {(dialog === 'login' || dialog === 'consultation') && (
          <Modal title={t(dialog)} onClose={() => setDialog(null)}>
            <p className="muted">{t(dialog === 'login' ? 'loginPreview' : 'consultPreview')}</p>
          </Modal>
        )}
      </SiteContext.Provider>
    </ThemeProvider>
  );
}
