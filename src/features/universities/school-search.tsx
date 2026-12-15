'use client';

import { useId, useState, type FormEvent } from 'react';
import { ChevronDown, Layers, MapPin, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { SelectField } from '@/components/ui/select-field';
import { Button } from '@/components/ui/button';
import { localPath, type Locale } from '@/i18n/config';
import { degrees, catalogOptions, type Filter, type Localized } from './catalog';
import { filterKeys, getFilters } from './search';

export function schoolOptions(options: Record<string, Localized>, locale: Locale, all: string) {
  return [
    { value: '', label: all },
    ...Object.entries(options).map(([value, names]) => ({ value, label: names[locale] })),
  ];
}

const advancedKeys = filterKeys.filter((key) => key !== 'city' && key !== 'degree');

export function SchoolSearch({
  params,
  onSearch,
  onReset,
  options = catalogOptions([]),
}: {
  options?: ReturnType<typeof catalogOptions>;
  params?: URLSearchParams;
  onSearch?: (data: FormData) => void;
  onReset?: () => void;
}) {
  const t = useTranslations();
  const ux = useTranslations('wikiUx');
  const filterId = useId();
  const locale = useLocale() as Locale;
  const listing = Boolean(onSearch);
  const values = params ? getFilters(params, options) : {};
  const [degree, setDegree] = useState(values.degree ?? '');
  const activeCount = filterKeys.filter((key) => values[key]).length;
  const [filtersOpen, setFiltersOpen] = useState(activeCount > 0 || params?.get('filters') === 'advanced');

  function select(key: Filter) {
    const label = t(!listing && key === 'major' ? 'majors' : key);
    const all = key === 'city' ? t('allCities') : t('all');
    const Icon = key === 'major' ? Layers : MapPin;
    const id = listing ? undefined : key === 'city' ? 'thanh-pho' : 'nganh-hoc';
    return (
      <SelectField
        key={key}
        name={key}
        label={label}
        id={id}
        leadingIcon={listing ? undefined : <Icon size={21} />}
        options={schoolOptions(options[key], locale, listing ? all : label)}
        defaultValue={values[key] ?? ''}
      />
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (!onSearch) return;
    event.preventDefault();
    onSearch(new FormData(event.currentTarget));
  }

  const nameField = (
    <label className="field name-field">
      <span>{t('searchName')}</span>
      <span className="input-wrap">
        <Search size={18} aria-hidden="true" />
        <input
          name="q"
          type="search"
          defaultValue={params?.get('q') ?? ''}
          placeholder={t(listing ? 'searchExample' : 'wikiSearchPlaceholder')}
          maxLength={100}
        />
      </span>
    </label>
  );
  const degreePicker = (
    <fieldset className="degree-picker">
      <legend className="sr-only">{t('degree')}</legend>
      {schoolOptions(degrees, locale, t('all')).map(({ value, label }) => (
        <label key={value}>
          <input
            type="radio"
            name="degree"
            value={value}
            checked={degree === value}
            onChange={() => setDegree(value)}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
  if (listing)
    return (
      <form className="search-panel listing-filter" action={localPath(locale, '/schools')} onSubmit={submit}>
        <div className="wiki-search-primary">
          {nameField}
          <Button type="submit">
            <Search size={18} />
            {t('search')}
          </Button>
          <button
            className="button button-outline wiki-filter-toggle"
            type="button"
            aria-controls={filterId}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontal size={18} />
            {ux('filterToggle')}
            {activeCount > 0 && <span>{activeCount}</span>}
          </button>
        </div>
        <div className="wiki-filter-body" id={filterId} data-open={filtersOpen}>
          {degreePicker}
          <div className="wiki-filter-row">
            {select('city')}
            <details
              className="advanced-filter"
              open={
                params?.get('filters') === 'advanced' ||
                advancedKeys.some((key) => !!values[key]) ||
                undefined
              }
            >
              <summary>
                <SlidersHorizontal size={17} />
                {t('advanced')}
                <ChevronDown size={16} />
              </summary>
              <div className="advanced-fields">{advancedKeys.map((key) => select(key))}</div>
            </details>
            <Button
              variant="outline"
              onClick={(event) => {
                event.currentTarget.form?.reset();
                setDegree('');
                onReset?.();
              }}
            >
              <RotateCcw size={16} />
              {t('reset')}
            </Button>
          </div>
          <Button type="submit" className="wiki-filter-apply">
            {ux('applyFilters')}
          </Button>
        </div>
      </form>
    );
  return (
    <form className="search-panel quick-search" action={localPath(locale, '/schools')} onSubmit={submit}>
      {degreePicker}
      <div className="search-fields">
        {nameField}
        {select('city')}
        {select('major')}
        <Button type="submit">
          <Search size={18} />
          {t('search')}
        </Button>
      </div>
    </form>
  );
}
