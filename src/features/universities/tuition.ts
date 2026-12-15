import type { Locale } from '@/i18n/config';
import type { University } from './catalog';
export function tuitionSummary(
  school: University,
  locale: Locale
): { text: string; rates: number; period?: string | null } | null {
  const rows = school.tuition ?? school.details?.costs.filter((cost) => cost.category === 'tuition');
  if (!rows?.length) return null;
  const first = rows[0];
  if (!rows.every((row) => row.currency === first.currency && row.period === first.period))
    return { text: '', rates: rows.length };
  const format = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: first.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const low = Math.min(...rows.map((row) => row.amount)),
    high = Math.max(...rows.map((row) => row.amount));
  return {
    text: low === high ? format.format(low) : format.format(low) + ' – ' + format.format(high),
    rates: rows.length,
    period: first.period,
  };
}
