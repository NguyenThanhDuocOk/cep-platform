'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ThemeProvider } from 'next-themes';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { GitCompareArrows, X } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { schoolLabel, classifications, degrees, institutionTypes, type University } from '@/features/universities/catalog';
import { isAdminPath, type Locale } from '@/i18n/config';

type StoreKey = 'favorites' | 'compare';
const eventName = 'cep:preferences';
const emptyIds: string[] = [];
const memory = new Map<string, string>();

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(eventName, callback);
  };
}

function storeName(key: StoreKey, scope: string) {
  return scope === 'guest' ? `cep:${key}` : `cep:user:${scope}:${key}`;
}
function read(key: StoreKey, scope: string) {
  if (scope === 'pending') return '';
  const name = storeName(key, scope);
  if (memory.has(name)) return memory.get(name) ?? '';
  try { return localStorage.getItem(name) ?? ''; } catch { return ''; }
}
function write(key: StoreKey, items: string[], scope = 'guest') {
  const name = storeName(key, scope);
  const value = items.join(',');
  try {
    localStorage.setItem(name, value);
    memory.delete(name);
  } catch {
    memory.set(name, value);
  }
  window.dispatchEvent(new Event(eventName));
}

function useIds(key: StoreKey, scope: string) {
  const value = useSyncExternalStore(subscribe, () => read(key, scope), () => '');
  return value ? value.split(',') : emptyIds;
}

type Preferences = {
  favorites: string[];
  compared: string[];
  toggleFavorite: (slug: string) => void;
  toggleCompare: (slug: string) => void;
  openPreview: (mode: 'consultation'|'compare') => void;
  signedIn: boolean;
  saving: boolean;
  savedUnavailable: boolean;
  recent: string[];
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

export function SiteProviders({ children, publicHeader, publicFooter }: {
  children: ReactNode; publicHeader: ReactNode; publicFooter: ReactNode;
}) {
  const admin = isAdminPath(usePathname());
  return <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem storageKey="cep:theme" disableTransitionOnChange>
    {admin ? children : <PublicSiteProviders>
      <div className="page-frame" id="page-top">
        {publicHeader}
        <main id="main-content" tabIndex={-1}>{children}</main>
        {publicFooter}
      </div>
    </PublicSiteProviders>}
  </ThemeProvider>;
}

function PublicSiteProviders({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  type Account = { path: string; user_id: string | null; saved: { slug: string }[]; recent: { slug: string }[]; error: boolean };
  const [accountState, setAccount] = useState<Account | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/universities/saved/', { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const data = await response.json();
        if (!controller.signal.aborted) setAccount({ path: pathname, user_id: data.user_id ?? null,
          saved: Array.isArray(data.saved) ? data.saved : [], recent: Array.isArray(data.recent) ? data.recent : [], error: !response.ok });
      }).catch(() => { if (!controller.signal.aborted) setAccount({ path: pathname, user_id: null, saved: [], recent: [], error: true }); });
    return () => controller.abort();
  }, [pathname]);
  const account = accountState?.path === pathname ? accountState : null;
  const scope = account && !account.error ? account.user_id ?? 'guest' : 'pending';
  const guestFavorites = useIds('favorites', scope);
  const favorites = account?.user_id ? account.saved.map(item => item.slug) : guestFavorites;
  const storedCompared = useIds('compare', scope);
  const compared = [...new Set(storedCompared)].slice(0, 3);
  const comparisonKey = compared.join(',');
  const [loaded, setLoaded] = useState<{ key: string; schools: University[]; error: boolean }>({ key: '', schools: [], error: false });
  useEffect(() => {
    if (!comparisonKey) return;
    const controller = new AbortController();
    const query = new URLSearchParams();
    comparisonKey.split(',').forEach(slug => query.append('slug', slug));
    fetch('/api/universities/compare/?' + query, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { if (!response.ok) throw new Error('Comparison unavailable'); return response.json() as Promise<University[]>; })
      .then(schools => { if (!controller.signal.aborted) setLoaded({ key: comparisonKey, schools, error: false }); })
      .catch(() => { if (!controller.signal.aborted) setLoaded({ key: comparisonKey, schools: [], error: true }); });
    return () => controller.abort();
  }, [comparisonKey]);
  const selected = loaded.key === comparisonKey ? loaded.schools : [];
  const compareError = loaded.key === comparisonKey && loaded.error;
  const [dialog, setDialog] = useState<'consultation' | 'compare' | null>(null);
  const [notice, setNotice] = useState('');

  const rows = [
    { label: t('city'), value: (school: University) => schoolLabel(school, 'city', school.city)[locale] },
    { label: t('institutionType'), value: (school: University) => institutionTypes[school.institutionType][locale] },
    { label: t('classification'), value: (school: University) => school.classification.map((tag) => classifications[tag][locale]).join(', ') },
    { label: t('degree'), value: (school: University) => school.degree.map((degree) => degrees[degree][locale]).join(', ') },
    { label: t('major'), value: (school: University) => school.major.map((major) => schoolLabel(school, 'major', major)[locale]).join(', ') },
    { label: t('cost'), value: (school: University) => school.details?.costs.map(cost => cost.label[locale] + ': ' + cost.amount + ' ' + cost.currency + (cost.period ? ' / ' + t('period_' + cost.period) : '')).join('; ') || t('notVerified') },
  ];

  return (
      <SiteContext.Provider value={{
        favorites, compared, openPreview: setDialog,
        signedIn: !!account?.user_id, saving: saving || !account, savedUnavailable: !!account?.error, recent: account?.recent.map(item => item.slug) ?? [],
        toggleFavorite: (slug) => {
          if (!account || account.error || saving) { setNotice(t('wikiV1.savedFailed')); return; }
          if (!account.user_id) { write('favorites', toggle(favorites, slug)); return; }
          const actor = account.user_id;
          setSaving(true);
          void fetch('/api/universities/saved/', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug, operation: favorites.includes(slug) ? 'remove' : 'save' }) })
            .then(async response => {
              if (!response.ok) throw Error();
              const data = await response.json();
              setAccount(previous => previous?.user_id === actor ? { ...previous, ...data, error: false } : previous);
            }).catch(() => setNotice(t('wikiV1.savedFailed'))).finally(() => setSaving(false));
        },
        toggleCompare: (slug) => {
          if (scope === 'pending') { setNotice(t('wikiV1.savedFailed')); return; }
          if (compared.length === 3 && !compared.includes(slug)) {
            setNotice(t('limit'));
            return;
          }
          setNotice('');
          write('compare', toggle(compared, slug), scope);
        },
      }}>
        {children}
        {notice && <p className="container data-callout" role="status">{notice}</p>}
        {compared.length > 0 && (
          <aside className="compare-bar" aria-label={t('compare')}>
            <div className="compare-copy">
              <GitCompareArrows size={19} /><strong>{t('selected', { count: selected.length })}</strong>
              {selected.length === 1 && <span>{t('compareHint')}</span>}
              <span className="compare-notice" role="status">{notice || (compareError ? t('errorTitle') : loaded.key !== comparisonKey ? t('loading') : selected.length < compared.length ? t('notVerified') : '')}</span>
            </div>
            <button className="button button-primary" disabled={selected.length < 2} onClick={() => setDialog('compare')}>{t('compare')}</button>
            <button className="icon-button" aria-label={t('clear')} title={t('clear')} onClick={() => { setNotice(''); write('compare', [], scope); }}><X size={18} /></button>
          </aside>
        )}
        {dialog === 'compare' && (
          <Modal title={t('compare')} onClose={() => setDialog(null)} wide>
            {selected.some(school => school.source.status === 'sample') && <p className="data-callout">{t('mockNote')}</p>}
            <div className="table-wrap" tabIndex={0} aria-label={t('compare')}>
              <table>
                <thead><tr><th scope="col">{t('quickInfo')}</th>{selected.map((school) => <th scope="col" key={school.slug}>{school.name[locale]}</th>)}</tr></thead>
                <tbody>{rows.map((row) => <tr key={row.label}><th scope="row">{row.label}</th>{selected.map((school) => <td key={school.slug}>{row.value(school) || '—'}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </Modal>
        )}
        {dialog === 'consultation' && (
          <Modal title={t(dialog)} onClose={() => setDialog(null)}>
            <p className="muted">{t('consultPreview')}</p>
          </Modal>
        )}
      </SiteContext.Provider>
  );
}
