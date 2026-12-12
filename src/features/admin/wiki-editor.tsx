'use client';

import { useActionState, useEffect, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { locales, type Locale } from '@/i18n/config';
import { WikiTranslations } from './wiki-translations';
import { WikiMediaUpload } from './wiki-media-upload';
import {
  addWikiReference,
  saveWikiDraft,
  suggestWikiSlug,
  wikiWorkflow,
  type WikiResult,
} from './wiki-actions';
import {
  emptyDraft,
  label,
  overviewFields,
  sectionMissing,
  sections,
  suggestSlug,
  type Content,
  type Draft,
  type FieldValue,
  type Labels,
  type Operation,
  type RecordDetail,
  type References,
  type SectionKey,
  type Translation,
} from './wiki-model';

const languages = { vi: 'Tiếng Việt', en: 'English', 'zh-cn': '简体中文' };
type Field = (typeof sections)[number]['fields'][number];

function Feedback({ result }: { result: WikiResult | null }) {
  const t = useTranslations('wikiCms');
  return (
    result && (
      <p
        className={result.status === 'saved' ? 'muted' : 'data-callout'}
        role={result.status === 'saved' ? 'status' : 'alert'}
      >
        {t(`result.${result.status}`)}
        {result.field && t.has(`field.${result.field}`) ? ` ${t(`field.${result.field}`)}` : ''}
      </p>
    )
  );
}

function FieldControl({
  field,
  value,
  set,
  choices,
}: {
  field: Field;
  value: FieldValue;
  set: (value: FieldValue) => void;
  choices?: { id: string; name: string }[];
}) {
  const t = useTranslations('wikiCms');
  const title = t(`field.${field.key}`);
  const optionLabel = (code: string) => t(`option.${code}`);
  const text = typeof value === 'string' || typeof value === 'number' ? value : '';
  if (field.type === 'localized' || field.type === 'multiline') {
    const names = (value ?? {}) as Labels;
    const Input = field.type === 'multiline' ? 'textarea' : 'input';
    return (
      <fieldset className="wiki-locales">
        <legend>
          {title}
          {field.required ? ' *' : ''}
        </legend>
        {locales.map((language) => (
          <label key={language}>
            {languages[language]}
            <Input
              lang={language}
              value={names[language] ?? ''}
              onChange={(event) => set({ ...names, [language]: event.target.value })}
            />
          </label>
        ))}
      </fieldset>
    );
  }
  if (field.type === 'checks') {
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className="wiki-checks">
        <legend>
          {title}
          {field.required ? ' *' : ''}
        </legend>
        {field.options?.map((code) => (
          <label key={code}>
            <input
              type="checkbox"
              checked={selected.includes(code)}
              onChange={(event) =>
                set(event.target.checked ? [...selected, code] : selected.filter((item) => item !== code))
              }
            />
            {optionLabel(code)}
          </label>
        ))}
      </fieldset>
    );
  }
  if (field.type === 'boolean')
    return (
      <label className="wiki-checks">
        <input type="checkbox" checked={value === true} onChange={(event) => set(event.target.checked)} />
        {title}
      </label>
    );
  if (field.type === 'select')
    return (
      <label>
        {title}
        {field.required ? ' *' : ''}
        <select value={text} required={field.required} onChange={(event) => set(event.target.value)}>
          <option value="">{t('select')}</option>
          {(choices ?? field.options?.map((id) => ({ id, name: optionLabel(id) })))?.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.name}
            </option>
          ))}
        </select>
      </label>
    );
  return (
    <label>
      {title}
      {field.required ? ' *' : ''}
      <input
        type={field.type === 'url' ? 'text' : field.type}
        inputMode={field.type === 'url' ? 'url' : undefined}
        value={field.type === 'date' ? String(text).slice(0, 10) : text}
        min={field.min}
        max={field.max}
        step={field.step}
        required={field.required}
        onChange={(event) => set(event.target.value)}
      />
    </label>
  );
}

function ReferenceForm({
  locale,
  kind,
  references,
}: {
  locale: Locale;
  kind: keyof References;
  references: References;
}) {
  const router = useRouter();
  const t = useTranslations('wikiCms');
  const [result, save, pending] = useActionState(async (previous: WikiResult | null, data: FormData) => {
    const response = await addWikiReference(locale, kind, previous, data);
    if (response.status === 'saved') router.refresh();
    return response;
  }, null);
  return (
    <form className="admin-account-form wiki-reference" action={save}>
      <h3>{t(`reference.${kind}`)}</h3>
      <label>
        {t('field.code')}
        <input name="code" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" />
      </label>
      {kind === 'city' && (
        <label>
          {t('reference.province')}
          <select name="parent" required defaultValue="">
            <option value="">{t('select')}</option>
            {references.province.map((province) => (
              <option key={province.id} value={province.id}>
                {label(province.names, locale)}
              </option>
            ))}
          </select>
        </label>
      )}
      {locales.map((language) => (
        <label key={language}>
          {languages[language]}
          <input name={language} lang={language} />
        </label>
      ))}
      <button
        className="button button-outline"
        disabled={pending || (kind === 'city' && !references.province.length)}
      >
        {t('add')}
      </button>
      <Feedback result={result} />
    </form>
  );
}

function Workflow({
  locale,
  slug,
  record,
  operation,
  dirty,
  expected,
}: {
  locale: Locale;
  slug: string;
  record: RecordDetail;
  operation: Operation | 'copy';
  dirty: boolean;
  expected: string | null;
}) {
  const t = useTranslations('wikiCms');
  const [result, dispatch, pending] = useActionState(
    wikiWorkflow.bind(
      null,
      locale,
      slug,
      record.revision.id,
      operation === 'submit' && expected ? expected : record.revision.updated_at,
      operation
    ),
    null
  );
  return (
    <form className="admin-account-form" action={dispatch}>
      {operation !== 'copy' && (
        <label>
          {t('reviewNote')}
          <textarea name="note" rows={2} maxLength={500} required={operation === 'reject'} />
        </label>
      )}
      <button
        className={operation === 'reject' ? 'button button-outline' : 'button button-primary'}
        disabled={pending || dirty}
      >
        {t(`operation.${operation}`)}
      </button>
      <Feedback result={result} />
    </form>
  );
}

export function WikiEditor({
  locale,
  existingSlug,
  record,
  references,
  editable,
  operations,
  created,
}: {
  locale: Locale;
  existingSlug?: string;
  record?: RecordDetail;
  references: References;
  editable: boolean;
  operations: (Operation | 'copy')[];
  created?: boolean;
}) {
  const t = useTranslations('wikiCms');
  const [slug, setSlug] = useState(existingSlug ?? '');
  const [workingDraft, setDraft] = useState<Draft>(() =>
    record ? { fields: record.revision, content: record.content } : emptyDraft()
  );
  const draft = !editable && record ? { fields: record.revision, content: record.content } : workingDraft;
  const [expected, setExpected] = useState(record?.revision.updated_at ?? null);
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<WikiResult | null>(created ? { status: 'saved' } : null);
  const [pending, startTransition] = useTransition();
  const [slugEdited, setSlugEdited] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const navigate = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (anchor && !anchor.getAttribute('href')?.startsWith('#') && !window.confirm(t('leaveConfirm'))) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', navigate, true);
    };
  }, [dirty, t]);

  function change(update: (previous: Draft) => Draft) {
    setDirty(true);
    setDraft(update);
  }
  function translation(language: Locale, field: 'name' | 'overview' | 'student_life', value: string) {
    if (!existingSlug && !slugEdited && field === 'name' && value.trim()) setSlug(suggestSlug(value));
    const next = draft.content.university_translations.find((row) => row.locale === language) ?? {
      id: crypto.randomUUID(),
      locale: language,
      name: '',
      overview: null,
      student_life: null,
    };
    change((previous) => ({
      ...previous,
      content: {
        ...previous.content,
        university_translations: [
          ...previous.content.university_translations.filter((row) => row.locale !== language),
          { ...next, [field]: value },
        ],
      },
    }));
  }
  function setRows(key: SectionKey, rows: Content[SectionKey]) {
    change((previous) => ({ ...previous, content: { ...previous.content, [key]: rows } }));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      try {
        const response = await saveWikiDraft(
          locale,
          slug.trim(),
          record?.revision.id ?? null,
          expected,
          draft
        );
        setResult(response);
        if (response.status === 'saved') {
          setExpected(response.updatedAt ?? null);
          setDirty(false);
        }
      } catch {
        setResult({ status: 'failed' });
      }
    });
  }
  function choices(field: Field) {
    const key = field.reference;
    if (!key) return undefined;
    if (key === 'city' || key === 'major' || key === 'province') {
      return references[key].map((row) => ({ id: row.id, name: label(row.names, locale) }));
    }
    const title = sections.find((section) => section.key === key)!.title;
    return draft.content[key].map((row, index) => ({
      id: row.id,
      name: label(row[title], locale) || t('untitled', { index: index + 1 }),
    }));
  }
  function clearRow(key: SectionKey, id: string) {
    // Detach optional links. Required relationships must be removed or reassigned explicitly.
    if (
      key === 'admission_cycles' &&
      draft.content.admission_requirements.some((row) => row.cycle_id === id)
    ) {
      setResult({ status: 'invalid', field: 'cycle_id' });
      return;
    }
    const target = { content_sources: 'source_id', programs: 'program_id', admission_cycles: 'cycle_id' }[
      key as 'content_sources' | 'programs' | 'admission_cycles'
    ];
    change((previous) => {
      const next = { ...previous.content, [key]: previous.content[key].filter((row) => row.id !== id) };
      if (target)
        for (const section of sections) {
          next[section.key] = next[section.key].map((row) =>
            row[target] === id ? { ...row, [target]: null } : row
          );
        }
      return { ...previous, content: next };
    });
  }

  return (
    <>
      <nav className="admin-quick-actions wiki-jump" aria-label={t('contentSections')}>
        <a href="#wiki-overview">{t('section.overview')}</a>
        {sections.map((section) => (
          <a
            key={section.key}
            href={'#wiki-' + section.key}
            onClick={() => document.getElementById('wiki-' + section.key)?.setAttribute('open', '')}
          >
            {t(`section.${section.key}`)}
          </a>
        ))}
      </nav>
      <WikiTranslations
        locale={locale}
        draft={draft}
        editable={editable}
        change={(next) => change(() => next)}
      />
      {editable && (
        <details className="admin-panel wiki-section">
          <summary>{t('references')}</summary>
          <p className="muted">{t('referenceHint')}</p>
          <div className="wiki-grid">
            {(['province', 'city', 'major'] as const).map((kind) => (
              <ReferenceForm key={kind} locale={locale} kind={kind} references={references} />
            ))}
          </div>
        </details>
      )}
      <form className="admin-account-form wiki-editor" onSubmit={submit} noValidate>
        <fieldset disabled={!editable || pending}>
          <div className="admin-panel wiki-section" id="wiki-overview">
            <h2>{t('section.overview')}</h2>
            <p className="muted">
              {t('translationProgress', {
                count: draft.content.university_translations.filter((row) => row.name.trim()).length,
              })}
            </p>
            <div className="wiki-grid">
              <label>
                {t('field.slug')} *
                <input
                  value={slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setSlug(event.target.value);
                    setDirty(true);
                  }}
                  readOnly={!!existingSlug}
                  maxLength={120}
                  required
                  autoComplete="off"
                />
                {!existingSlug && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      startTransition(async () => {
                        const name =
                          draft.content.university_translations.find(
                            (row) => row.locale === 'en' && row.name.trim()
                          )?.name ||
                          draft.content.university_translations.find((row) => row.name.trim())?.name ||
                          slug;
                        const next = await suggestWikiSlug(locale, name);
                        if (next) {
                          setSlug(next);
                          setSlugEdited(true);
                          setDirty(true);
                        } else setResult({ status: 'failed' });
                      })
                    }
                  >
                    {t('suggestSlug')}
                  </button>
                )}
              </label>
              {overviewFields.map((field) => (
                <FieldControl
                  key={field.key}
                  field={field}
                  value={draft.fields[field.key]}
                  choices={choices(field)}
                  set={(value) =>
                    change((previous) => ({
                      ...previous,
                      fields: { ...previous.fields, [field.key]: value },
                    }))
                  }
                />
              ))}
            </div>
            <div className="wiki-grid">
              {locales.map((language) => {
                const row: Translation | undefined = draft.content.university_translations.find(
                  (item) => item.locale === language
                );
                return (
                  <fieldset className="wiki-locales" key={language} lang={language}>
                    <legend>{languages[language]}</legend>
                    <label>
                      {t('field.name')}
                      <input
                        value={row?.name ?? ''}
                        onChange={(event) => translation(language, 'name', event.target.value)}
                      />
                    </label>
                    <label>
                      {t('field.overview')}
                      <textarea
                        rows={4}
                        value={row?.overview ?? ''}
                        onChange={(event) => translation(language, 'overview', event.target.value)}
                      />
                    </label>
                    <label>
                      {t('field.student_life')}
                      <textarea
                        rows={3}
                        value={row?.student_life ?? ''}
                        onChange={(event) => translation(language, 'student_life', event.target.value)}
                      />
                    </label>
                  </fieldset>
                );
              })}
            </div>
          </div>
          {sections.map((section) => (
            <details className="admin-panel wiki-section" key={section.key} id={'wiki-' + section.key}>
              <summary>
                {t(`section.${section.key}`)} ({draft.content[section.key].length})
              </summary>
              {sectionMissing(section, draft.content[section.key]) > 0 && (
                <p className="data-callout">
                  {t('missingFields', {
                    count: sectionMissing(section, draft.content[section.key]),
                  })}
                </p>
              )}
              {section.key === 'university_media' && editable && <p className="muted">{t('imageHint')}</p>}
              {[...draft.content[section.key]]
                .sort((a, b) =>
                  section.key === 'university_media' ? Number(a.position) - Number(b.position) : 0
                )
                .map((row, index) => (
                  <fieldset className="wiki-row" key={row.id}>
                    <legend>
                      {label(row[section.title], locale).slice(0, 100) || t('untitled', { index: index + 1 })}
                    </legend>
                    <div className="wiki-grid">
                      {section.fields.map((field) => (
                        <FieldControl
                          key={field.key}
                          field={field}
                          value={row[field.key] ?? null}
                          choices={choices(field)}
                          set={(value) =>
                            setRows(
                              section.key,
                              draft.content[section.key].map((item) =>
                                item.id === row.id ? { ...item, [field.key]: value } : item
                              )
                            )
                          }
                        />
                      ))}
                    </div>
                    {section.key === 'university_media' && editable && (
                      <WikiMediaUpload
                        locale={locale}
                        revision={record?.revision.id}
                        row={row}
                        sourceUrl={String(
                          draft.content.content_sources.find((source) => source.id === row.source_id)?.url ??
                            ''
                        )}
                        change={(next) =>
                          change((previous) => ({
                            ...previous,
                            content: {
                              ...previous.content,
                              university_media: previous.content.university_media.map((item) =>
                                item.id === row.id
                                  ? { ...item, asset_id: next.asset_id, asset_url: next.asset_url }
                                  : item
                              ),
                            },
                          }))
                        }
                      />
                    )}
                    {section.key === 'university_media' && editable && row.kind === 'gallery' && (
                      <div className="admin-quick-actions">
                        {[-1, 1].map((direction) => (
                          <button
                            className="button button-outline"
                            type="button"
                            key={direction}
                            onClick={() => {
                              const gallery = draft.content.university_media
                                .filter((item) => item.kind === 'gallery')
                                .sort((a, b) => Number(a.position) - Number(b.position));
                              const from = gallery.findIndex((item) => item.id === row.id);
                              const to = from + direction;
                              if (to < 0 || to >= gallery.length) return;
                              [gallery[from], gallery[to]] = [gallery[to], gallery[from]];
                              setRows(
                                'university_media',
                                draft.content.university_media.map((item) =>
                                  item.kind === 'gallery'
                                    ? {
                                        ...item,
                                        position: gallery.findIndex((image) => image.id === item.id),
                                      }
                                    : item
                                )
                              );
                            }}
                          >
                            {t(direction < 0 ? 'moveUp' : 'moveDown')}
                          </button>
                        ))}
                      </div>
                    )}
                    {editable && (
                      <button
                        type="button"
                        className="button button-outline"
                        onClick={() => clearRow(section.key, row.id)}
                      >
                        {t('remove')}
                      </button>
                    )}
                  </fieldset>
                ))}
              {editable && (
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => {
                    const values = Object.fromEntries(
                      section.fields.map((field) => [
                        field.key,
                        field.type === 'checks'
                          ? []
                          : field.type === 'boolean'
                            ? false
                            : field.key === 'position'
                              ? Math.max(
                                  -1,
                                  ...draft.content[section.key].map((row) => Number(row.position ?? 0))
                                ) + 1
                              : null,
                      ])
                    );
                    setRows(section.key, [
                      ...draft.content[section.key],
                      { id: crypto.randomUUID(), ...values },
                    ]);
                  }}
                >
                  {t('add')}
                </button>
              )}
            </details>
          ))}
          {editable && (
            <button type="submit" className="button button-primary">
              {pending ? t('saving') : t('saveDraft')}
            </button>
          )}
        </fieldset>
        <Feedback result={result} />
      </form>
      {record && operations.length > 0 && (
        <section className="admin-panel">
          <h2>{t('workflow')}</h2>
          {operations.includes('submit') && <p className="muted">{t('submitHint')}</p>}
          {dirty && (
            <p role="status" className="muted">
              {t('unsaved')}
            </p>
          )}
          <div className="wiki-grid">
            {operations.map((operation) => (
              <Workflow
                key={operation}
                locale={locale}
                slug={slug}
                record={record}
                operation={operation}
                dirty={dirty || pending}
                expected={expected}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
