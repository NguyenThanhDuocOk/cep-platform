'use client';

import { useActionState, useState, useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { locales, type Locale } from '@/i18n/config';
import { saveProfile, type ProfileResult } from './profile-actions';

function ProfileFeedback({ result }: { result: ProfileResult | null }) {
  const t = useTranslations('portal');
  if (!result) return null;
  const success = result === 'nameSaved' || result === 'languageSaved';
  return <p className="data-callout" role={success ? 'status' : 'alert'}>{t(result)}</p>;
}

export function DisplayNameSettings({ locale, name }: { locale: Locale; name: string | null }) {
  const t = useTranslations('portal');
  const [draft, setDraft] = useState(name ?? '');
  const [result, action, pending] = useActionState(async (previous: ProfileResult | null, form: FormData) => {
    const result = await saveProfile(locale, 'name', previous, form);
    if (result === 'nameSaved') setDraft(String(form.get('name')).trim());
    return result;
  }, null);
  return <form action={action} className="portal-form" aria-busy={pending}>
    <label className="field">
      <span>{t('displayName')}</span>
      <input name="name" autoComplete="nickname" value={draft} onChange={event => setDraft(event.target.value)} disabled={pending} maxLength={200}
        aria-describedby="portal-name-help" aria-invalid={result === 'nameInvalid'} />
    </label>
    <p className="muted" id="portal-name-help">{t('nameHelp')}</p>
    <Button type="submit" disabled={pending}>{t(pending ? 'saving' : 'saveName')}</Button>
    <ProfileFeedback result={pending ? null : result} />
  </form>;
}

export function LanguageSettings({ locale, preferred, saved }: { locale: Locale; preferred: Locale; saved: boolean }) {
  const t = useTranslations('portal');
  const [result, action, pending] = useActionState(saveProfile.bind(null, locale, 'language'), saved ? 'languageSaved' : null);
  return <form action={action} className="portal-form" aria-busy={pending}>
    <SelectField name="language" label={t('profileLanguage')} defaultValue={preferred}
      aria-describedby="portal-language-help" aria-invalid={result === 'languageInvalid'} required
      options={locales.map(value => ({ value, label: t(`languages.${value}`) }))} />
    <p className="muted" id="portal-language-help">{t('languageHelp')}</p>
    <Button type="submit" disabled={pending}>{t(pending ? 'saving' : 'saveLanguage')}</Button>
    <ProfileFeedback result={pending ? null : result} />
  </form>;
}

const subscribe = () => () => {};
const themes = ['light', 'dark', 'system'] as const;

export function ThemeSettings() {
  const t = useTranslations('portal');
  const { theme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return <div className="portal-form">
    <SelectField label={t('appearance')} value={hydrated ? theme ?? 'light' : 'light'} disabled={!hydrated}
      options={themes.map(value => ({ value, label: t(`themes.${value}`) }))}
      onChange={event => setTheme(event.target.value)} aria-describedby="portal-theme-help" />
    <p className="muted" id="portal-theme-help">{t('themeHelp')}</p>
  </div>;
}
