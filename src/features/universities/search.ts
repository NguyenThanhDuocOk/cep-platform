import { catalogOptions, schoolLabel, filterOptions, type Filter, type University } from './catalog';
import type { Locale } from '@/i18n/config';

export const filterKeys = Object.keys(filterOptions) as Filter[];
export const pageSizes = [6, 9, 12] as const;

function normalize(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

export function getFilters(params: URLSearchParams, options = catalogOptions([])) {
  const selected: Partial<Record<Filter, string>> = {};
  for (const key of filterKeys) {
    const value = params.get(key);
    if (value && Object.hasOwn(options[key], value)) selected[key] = value;
  }
  return selected;
}

export function getSchoolResults(data: University[], params: URLSearchParams, locale: Locale, favorites: string[]) {
  const query = normalize(params.get('q')?.trim() ?? '');
  const filters = getFilters(params, catalogOptions(data));
  const saved = params.get('saved') === '1';
  const ordered = data.filter((school) => {
    if (saved && !favorites.includes(school.slug)) return false;
    const searchText = [...Object.values(school.name), ...Object.values(schoolLabel(school, 'city', school.city)),
      ...Object.values(schoolLabel(school, 'province', school.province))].join(' ');
    if (query && !query.split(/\s+/).every((term) => normalize(searchText).includes(term))) return false;
    return filterKeys.every((key) => {
      const selected = filters[key];
      const value = school[key];
      return !selected || (Array.isArray(value) ? value.some((item) => item === selected) : value === selected);
    });
  });

  if (params.get('sort') === 'name') {
    ordered.sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale));
  }

  const pageSize = pageSizes.find((size) => String(size) === params.get('size')) ?? pageSizes[0];
  const lastPage = Math.max(1, Math.ceil(ordered.length / pageSize));
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) ? Math.min(Math.max(1, requested), lastPage) : 1;
  return { results: ordered.slice((page - 1) * pageSize, page * pageSize), total: ordered.length, page, lastPage, pageSize };
}

export function coverPath(school: University) {
  return school.coverUrl ?? (school.cover ? `/images/campus-${school.cover}.webp` : '/images/hero-campus.webp');
}
