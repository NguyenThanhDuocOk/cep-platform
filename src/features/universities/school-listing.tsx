'use client';
import './wiki-ux.css';

import { useRef, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Bookmark, ChevronLeft, ChevronRight, LayoutGrid, List, Search, X } from 'lucide-react';
import { localPath, type Locale } from '@/i18n/config';
import { useSite } from '@/components/layout/site-providers';
import { SelectField } from '@/components/ui/select-field';
import { catalogOptions, type University } from './catalog';
import { filterKeys, getFilters, getSchoolResults, pageSizes } from './search';
import { SchoolSearch } from './school-search';
import { SchoolGrid } from './school-card';

export function SchoolListing({ schools }: { schools: University[] }) {
  const t = useTranslations();
  const ux=useTranslations('wikiUx');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const current = useSearchParams();
  const params = new URLSearchParams(current.toString());
  const { favorites } = useSite();
  const resultsTop = useRef<HTMLDivElement>(null);
  const { results, total, page, lastPage, pageSize } = getSchoolResults(schools, params, locale, favorites);
  const options = catalogOptions(schools);
  const filters = getFilters(params, options);
  const saved = params.get('saved') === '1';
  const list = params.get('view') === 'list';
  const query = params.get('q')?.trim();
  const chips = [
    ...(query ? [{ key: 'q', value: query }] : []),
    ...filterKeys.flatMap((key) => {
      const value = filters[key];
      const labels = options[key];
      return value ? [{ key, value: labels[value][locale] }] : [];
    }),
  ];

  function update(changes: Record<string, string>, goToResults = false) {
    const next = new URLSearchParams(current.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (next.toString() !== current.toString()) {
      const queryString = next.toString();
      startTransition(() => router.push(localPath(locale, '/schools') + (queryString ? '?' + queryString : ''), { scroll: false }));
    }
    if (goToResults) resultsTop.current?.scrollIntoView({ block: 'start' });
  }

  function reset() {
    update(Object.fromEntries([...filterKeys, 'q', 'page', 'saved'].map((key) => [key, ''])));
  }

  const filterRevision = JSON.stringify(['q', ...filterKeys].map((key) => params.get(key) ?? ''));
  const savedEmpty = saved && favorites.length === 0;

  return (
    <div className="container directory-body">
      <SchoolSearch options={options} key={filterRevision} params={params} onReset={reset} onSearch={(data) => update({
        ...Object.fromEntries(['q', ...filterKeys].map((key) => [key, String(data.get(key) ?? '').trim()])), page: '',
      }, true)} />
      <section className="directory-results" aria-busy={pending}>
        <div className="results-toolbar" ref={resultsTop}>
          <div className="result-count"><h2 aria-live="polite">{t('results', { count: total })}</h2>{schools.some(school => school.source.status === 'sample') && <span className="meta-pill">{t('mock')}</span>}</div>
          <div className="result-controls">
            <button type="button" className="button button-outline saved-toggle" aria-pressed={saved}
              onClick={() => update({ saved: saved ? '' : '1', page: '' })}>
              <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />{t('saved')}{favorites.length > 0 && <span className="saved-count">{favorites.length}</span>}
            </button>
            <SelectField label={t('sort')} aria-label={t('sort')} compact value={params.get('sort') === 'name' ? 'name' : ''}
              options={[{ value: '', label: t('featuredSort') }, { value: 'name', label: t('nameSort') }]} onChange={(event) => update({ sort: event.target.value, page: '' })} />
            <div className="view-toggle">
              <button className="icon-button" type="button" aria-pressed={!list} aria-label={t('grid')} title={t('grid')} onClick={() => update({ view: '' })}><LayoutGrid size={17} /></button>
              <button className="icon-button" type="button" aria-pressed={list} aria-label={t('list')} title={t('list')} onClick={() => update({ view: 'list' })}><List size={19} /></button>
            </div>
          </div>
        </div>
        {chips.length > 0 && <div className="filter-chips">
          {chips.map((chip) => <button key={chip.key} type="button" className="filter-chip" aria-label={t('remove') + ' ' + chip.value}
            onClick={() => update({ [chip.key]: '', page: '' })}>{chip.value}<X size={14} /></button>)}
          <button type="button" className="text-link" onClick={reset}>{t('clear')}</button>
        </div>}
        {results.length ? <div inert={pending}><SchoolGrid schools={results} locale={locale} list={list} /></div> : (
          <div className="empty-state">
            {savedEmpty ? <Bookmark size={30} /> : <Search size={30} />}
            <h3>{t(savedEmpty ? 'emptySaved' : 'empty')}</h3>
            <p>{savedEmpty?t('emptySavedHint'):ux('noResults')}</p>
            <button type="button" className="button button-outline" onClick={reset}>{t('reset')}</button>
          </div>
        )}
        {total > 0 && <nav className="pagination" aria-label={t('pagination')}>
          <div className="page-numbers">
            <button className="icon-button" type="button" aria-label={t('prev')} disabled={page <= 1} onClick={() => update({ page: String(page - 1) }, true)}><ChevronLeft size={19} /></button>
            {[...new Set([1, ...Array.from({ length: Math.min(5, lastPage) }, (_, index) =>
              Math.min(Math.max(1, page - 2), Math.max(1, lastPage - 4)) + index), lastPage])].map((number, index, numbers) => <span key={number}>
              {index > 0 && number - numbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
              <button className="icon-button" type="button" key={number} aria-current={page === number ? 'page' : undefined}
                aria-label={t('page', { page: number })} onClick={() => update({ page: String(number) }, true)}>{number}</button>
            </span>)}
            <button className="icon-button" type="button" aria-label={t('next')} disabled={page >= lastPage} onClick={() => update({ page: String(page + 1) }, true)}><ChevronRight size={19} /></button>
          </div>
          <SelectField label={t('pageSize')} value={String(pageSize)} compact
            options={pageSizes.map((size) => ({ value: String(size), label: String(size) }))}
            onChange={(event) => update({ size: event.target.value, page: '' }, true)} />
        </nav>}
      </section>
    </div>
  );
}
