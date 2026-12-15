'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { type Locale } from '@/i18n/config';
import { Modal } from '@/components/ui/modal';
import { contentGroups, groupFingerprint, changedGroupFields, type ContentGroup } from './wiki-content-view';
import type { Draft, FieldValue, References } from './wiki-model';

function GroupContent({ group, language }: { group: ContentGroup; language?: Locale }) {
  const t = useTranslations('wikiCms');
  const ux = useTranslations('wikiUx');
  const value = (input: FieldValue, option = false): React.ReactNode => {
    if (input === null || input === '' || input === undefined) return '—';
    if (typeof input === 'boolean') return ux(input ? 'yes' : 'no');
    if (Array.isArray(input))
      return (
        input.map((item) => (option && t.has('option.' + item) ? t('option.' + item) : item)).join(', ') ||
        '—'
      );
    if (typeof input === 'object')
      return language
        ? input[language] || input.vi || input.en || input['zh-cn'] || '—'
        : Object.entries(input).map(([key, text]) => (
            <span className="wiki-compare-language" key={key} lang={key}>
              <small>{key.toUpperCase()}</small> {text}
            </span>
          ));
    return option && t.has('option.' + String(input)) ? t('option.' + String(input)) : String(input);
  };
  if (!group.rows.length) return <p className="muted">{ux('emptySection')}</p>;
  return (
    <div className="wiki-content-view">
      {group.rows
        .filter(
          (row) =>
            !language || !['VI', 'EN', 'ZH-CN'].includes(row.title) || row.title === language.toUpperCase()
        )
        .map((row, index) => (
          <div key={index}>
            {row.title && <h4>{row.title}</h4>}
            <dl>
              {row.fields
                .filter((field) => field.value !== null && field.value !== '' && field.value !== undefined)
                .map((field) => (
                  <div key={field.key}>
                    <dt>{t('field.' + field.key)}</dt>
                    <dd>{value(field.value, field.option)}</dd>
                  </div>
                ))}
            </dl>
          </div>
        ))}
    </div>
  );
}
export function WikiContentPreview({
  draft,
  references,
  locale,
}: {
  draft: Draft;
  references: References;
  locale: Locale;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations('wikiUx'),
    labels = useTranslations('wikiCms');
  return (
    <>
      <button type="button" className="button button-outline" onClick={() => setOpen(true)}>
        {t('preview')}
      </button>
      {open && (
        <Modal title={t('draftPreview')} wide onClose={() => setOpen(false)}>
          {contentGroups(draft, references, locale)
            .filter((group) => group.rows.length)
            .map((group) => (
              <section key={group.key}>
                <h3>{labels('section.' + group.key)}</h3>
                <GroupContent group={group} language={locale} />
              </section>
            ))}
        </Modal>
      )}
    </>
  );
}
export function WikiContentSummary({
  draft,
  references,
  locale,
}: {
  draft: Draft;
  references: References;
  locale: Locale;
}) {
  const t = useTranslations('wikiCms');
  return (
    <div className="wiki-import-summary">
      {contentGroups(draft, references, locale)
        .filter((group) => group.rows.length)
        .map((group) => (
          <details key={group.key}>
            <summary>
              {t('section.' + group.key)}
              {group.key !== 'overview' && <> · {group.rows.length}</>}
            </summary>
            <GroupContent group={group} language={locale} />
          </details>
        ))}
    </div>
  );
}
export function WikiRevisionComparison({
  before,
  after,
  references,
  locale,
}: {
  before?: Draft;
  after: Draft;
  references: References;
  locale: Locale;
}) {
  const t = useTranslations('wikiUx'),
    fields = useTranslations('wikiCms');
  const groups = contentGroups(after, references, locale),
    previous = before ? contentGroups(before, references, locale) : [];
  const changed = groups.filter(
    (group) =>
      groupFingerprint(group) !==
      groupFingerprint(previous.find((old) => old.key === group.key) ?? { key: group.key, rows: [] })
  );
  return (
    <details className="admin-panel wiki-comparison" open>
      <summary>
        {t('compareRevision')}{' '}
        <span className="muted">
          {before ? t('changedSections', { count: changed.length }) : t('firstPublication')}
        </span>
      </summary>
      {before &&
        changed.map((group) => {
          const [oldChanges, newChanges] = changedGroupFields(
            previous.find((old) => old.key === group.key)!,
            group
          );
          return (
            <section key={group.key}>
              <h3>{fields('section.' + group.key)}</h3>
              <div className="wiki-comparison-columns">
                <div>
                  <h4>{t('publishedVersion')}</h4>
                  <GroupContent group={oldChanges} />
                </div>
                <div>
                  <h4>{t('currentVersion')}</h4>
                  <GroupContent group={newChanges} />
                </div>
              </div>
            </section>
          );
        })}
      {before && changed.length === 0 && <p className="muted">{t('unchanged')}</p>}
    </details>
  );
}
