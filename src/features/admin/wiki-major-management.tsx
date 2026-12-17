'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { locales, type Locale } from '@/i18n/config';
import { manageWikiMajor } from './wiki-actions';
import { label, type Reference } from './wiki-model';

function MajorForm({ locale, major }: { locale: Locale; major: Reference }) {
  const cms = useTranslations('wikiManage');
  const wiki = useTranslations('wikiCms');
  const router = useRouter();
  const [result, dispatch, pending] = useActionState(async (_previous: string, form: FormData) => {
    const response = await manageWikiMajor(locale, major.id, major.names, form);
    if (response.status === 'saved') router.refresh();
    return response.status;
  }, '');
  return <form action={dispatch} className="admin-account-form">
    <div className="wiki-grid">
      {locales.map(language => <label key={language}>{language.toUpperCase()}
        <input name={language} lang={language} maxLength={500} defaultValue={major.names[language] ?? ''} />
      </label>)}
    </div>
    <div className="admin-quick-actions">
      <button className="button button-outline" name="operation" value="save" disabled={pending}>{cms('saveMajor')}</button>
      <button className="button button-outline" name="operation" value="delete" disabled={pending}
        onClick={event => { if (!window.confirm(cms('confirm.deleteMajor'))) event.preventDefault(); }}>{cms('trash')}</button>
    </div>
    {result && <p role={result === 'saved' ? 'status' : 'alert'}>
      {result === 'referenced' ? cms('majorInUse') : wiki('result.' + result)}
    </p>}
  </form>;
}

export function WikiMajorManagement({ locale, majors }: {locale: Locale; majors: Reference[]}) {
  const t = useTranslations('wikiManage');
  const wiki = useTranslations('wikiCms');
  const [selected, select] = useState('');
  const major = majors.find(item => item.id === selected);
  return <details className="admin-panel wiki-section">
    <summary>{t('manageMajors')}</summary>
    <label>{wiki('reference.major')}<select value={major?.id ?? ''} onChange={event => select(event.target.value)}>
      <option value="">{wiki('select')}</option>
      {majors.map(item => <option key={item.id} value={item.id}>{label(item.names, locale) || item.code}</option>)}
    </select></label>
    {major && <MajorForm key={major.id} locale={locale} major={major} />}
  </details>;
}
