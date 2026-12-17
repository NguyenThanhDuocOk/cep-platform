'use client';

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { locales, type Locale } from '@/i18n/config';
import { localPath } from '@/i18n/config';
import { Plus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { WikiContentPreview } from './wiki-content-preview';
import { WikiTranslations } from './wiki-translations';
import { WikiMediaUpload } from './wiki-media-upload';
import { WikiMediaLibrary } from './wiki-media-library';
import { WikiMajorManagement } from './wiki-major-management';
import {
  addWikiReference,
  saveWikiDraft,
  publishWikiDraft,
  suggestWikiSlug,
  wikiWorkflow,
  type WikiResult,
} from './wiki-actions';
import {
  emptyDraft,
  label,
  overviewFields,
  sectionMissing,
  validateDraft,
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
const contentGroups = {
  overview: ['university_rankings', 'references'],
  programs: ['programs', 'admission_cycles', 'admission_requirements'],
  finance: ['scholarships', 'cost_items'],
  campus: ['housing_options', 'required_documents'],
  images: ['university_media'],
  sources: ['content_sources'],
} as const;
type ContentGroup = keyof typeof contentGroups;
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
  language,
}: {
  field: Field;
  language: Locale;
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
        {[language].map((language) => (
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
  operations,
  dirty,
  expected,
}: {
  locale: Locale;
  slug: string;
  record: RecordDetail;
  operations: (Operation | 'copy')[];
  dirty: boolean;
  expected: string | null;
}) {
  const t = useTranslations('wikiCms');
  const ux = useTranslations('wikiUx');
  const [result, dispatch, pending] = useActionState(async (previous: WikiResult | null, data: FormData) => {
    const operation = String(data.get('operation')) as Operation | 'copy';
    if (!operations.includes(operation)) return { status: 'denied' } as WikiResult;
    if (operation === 'reject' && !String(data.get('note') ?? '').trim())
      return { status: 'invalid', field: 'note' } as WikiResult;
    return wikiWorkflow(
      locale,
      slug,
      record.revision.id,
      operation === 'submit' && expected ? expected : record.revision.updated_at,
      operation,
      previous,
      data
    );
  }, null);
  return (
    <form className="wiki-workflow" action={dispatch}>
      {operations.some(
        (operation) => operation === 'approve' || operation === 'reject' || operation === 'publish'
      ) && (
        <label>
          {t('reviewNote')}
          <textarea name="note" rows={2} maxLength={500} aria-invalid={result?.field === 'note'} />
        </label>
      )}
      <div className="admin-quick-actions">
        {operations.map((operation) => (
          <button
            key={operation}
            name="operation"
            value={operation}
            className={operation === 'reject' ? 'button button-outline' : 'button button-primary'}
            disabled={pending || dirty}
          >
            {t('operation.' + operation)}
          </button>
        ))}
      </div>
      {result?.field === 'note' ? (
        <p role="alert" className="data-callout">
          {ux('rejectionNoteRequired')}
        </p>
      ) : (
        <Feedback result={result} />
      )}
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
  translationAvailable = false,
  comparison,
  immediatePublish = false,
  managed = false,
}: {
  locale: Locale;
  existingSlug?: string;
  record?: RecordDetail;
  references: References;
  editable: boolean;
  operations: (Operation | 'copy')[];
  created?: boolean;
  translationAvailable?: boolean;
  comparison?: ReactNode;
  immediatePublish?: boolean;
  managed?: boolean;
}) {
  const t = useTranslations('wikiCms');
  const router = useRouter();
  const ux = useTranslations('wikiUx');
  const cms = useTranslations('wikiManage');
  const v1 = useTranslations('wikiV1');
  const [language, setLanguage] = useState<Locale>(locale);
  const [active, setActive] = useState<string>(comparison ? 'comparison' : 'overview');
  const [activeGroup, setActiveGroup] = useState<ContentGroup>('overview');
  function selectGroup(group: ContentGroup) {
    setActiveGroup(group);
    setActive(group === 'overview' ? 'overview' : contentGroups[group][0]);
  }
  const [autosave, setAutosave] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [savedTime, setSavedTime] = useState<string | null>(null);
  const [saveMode, setSaveMode] = useState<'manual' | 'auto' | null>(null);
  const edits = useRef(0);
  const saving = useRef(false);
  const [slug, setSlug] = useState(existingSlug ?? '');
  const [workingDraft, setDraft] = useState<Draft>(() =>
    record ? { fields: record.revision, content: record.content } : emptyDraft()
  );
  const draft = useMemo(
    () => (!editable && record ? { fields: record.revision, content: record.content } : workingDraft),
    [editable, record, workingDraft]
  );
  const target = record?.revision.id ?? null;
  const validDraft = useMemo(() => {
    try {
      validateDraft(draft);
      return true;
    } catch {
      return false;
    }
  }, [draft]);
  const [expected, setExpected] = useState(record?.revision.updated_at ?? null);
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<WikiResult | null>(created ? { status: 'saved' } : null);
  const [pending, startTransition] = useTransition();
  const [slugEdited, setSlugEdited] = useState(false);
  function publishNow() {
    if (saving.current) return;
    saving.current = true;
    setAutosave(false);
    setSaveMode('manual');
    startTransition(async () => {
      try {
        const response = await publishWikiDraft(
          locale, slug.trim(), target,
          editable ? expected : record?.revision.updated_at ?? null,
          editable ? draft : null, managed
        );
        setResult(response);
        if (response.published) {
          setDirty(false);
          router.replace(localPath(locale, '/admin/wiki/' + slug.trim()) + '?published=1');
          router.refresh();
        }
      } catch {
        setResult({ status: 'failed' });
      } finally {
        saving.current = false;
        setSaveMode(null);
      }
    });
  }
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
    if (mediaBusy) return;
    edits.current++;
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
  const saveCurrent = useCallback(
    (mode: 'manual' | 'auto') => {
      if (saving.current) return;
      if (mode === 'auto') {
        try {
          validateDraft(draft);
        } catch {
          return;
        }
      }
      saving.current = true;
      setSaveMode(mode);
      const generation = edits.current;
      startTransition(async () => {
        try {
          const response = await saveWikiDraft(locale, slug.trim(), target, expected, draft, managed);
          setResult(response);
          if (response.status === 'saved') {
            setExpected(response.updatedAt ?? null);
            setSavedTime(
              new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            );
            if (edits.current === generation) setDirty(false);
          } else if (['conflict', 'denied', 'unavailable', 'failed'].includes(response.status))
            setAutosave(false);
          if (response.status === 'invalid') {
            const incomplete = sections.find(
              (section) => sectionMissing(section, draft.content[section.key]) > 0
            );
            setActive(incomplete?.key ?? 'overview');
            if (incomplete && managed) {
              const group = (Object.keys(contentGroups) as ContentGroup[]).find(key =>
                (contentGroups[key] as readonly string[]).includes(incomplete.key));
              setActiveGroup(group ?? 'overview');
            }
          }
        } catch {
          setResult({ status: 'failed' });
          setAutosave(false);
        } finally {
          saving.current = false;
          setSaveMode(null);
        }
      });
    },
    [draft, expected, locale, target, slug, managed]
  );
  useEffect(() => {
    if (!autosave || !dirty || !editable || !record || saving.current) return;
    const timer = setTimeout(() => saveCurrent('auto'), 8000);
    return () => clearTimeout(timer);
  }, [autosave, dirty, editable, record, saveCurrent]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveCurrent('manual');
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
    if (managed && !window.confirm(cms('confirm.removeRow'))) return;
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
      <div className="wiki-editor-toolbar">
        <div className="wiki-save-state" role="status">
          {pending
            ? ux('saving')
            : dirty
              ? ux('unsaved')
              : savedTime
                ? ux('savedAt', { time: savedTime })
                : created
                  ? t('result.saved')
                  : ux('workspace')}
          {result?.status === 'conflict' && <strong role="alert">{ux('conflict')}</strong>}
        </div>
        <div className="wiki-toolbar-actions">
          {immediatePublish && (
            <button type="button" className="button button-primary" disabled={pending || mediaBusy} onClick={publishNow}>
              {managed ? cms(record?.published ? 'updateWebsite' : 'publish') : ux('publishNow')}
            </button>
          )}
          {editable && (
            <button type="submit" form="wiki-draft-form" className={immediatePublish ? 'button button-outline' : 'button button-primary'} disabled={pending || mediaBusy}>
              {pending ? t('saving') : t('saveDraft')}
            </button>
          )}
          <WikiContentPreview draft={draft} references={references} locale={language} />
          {record && operations.length > 0 && (
            <Workflow
              locale={locale}
              slug={slug}
              record={record}
              operations={operations}
              dirty={dirty || pending}
              expected={expected}
            />
          )}
        </div>
      </div>
      {immediatePublish && <Feedback result={result} />}
      {editable && (
        <div className="wiki-autosave">
          <label>
            <input
              type="checkbox"
              checked={autosave}
              disabled={!record}
              onChange={(event) => setAutosave(event.target.checked)}
            />
            {ux('autosave')}
          </label>
          <small className="muted">{record ? ux('autosaveHint') : ux('autosaveNew')}</small>
        </div>
      )}
      {autosave && dirty && !validDraft && (
        <p role="status" className="muted">
          {ux('autosaveIncomplete')}
        </p>
      )}
      <div className={`wiki-workspace${managed ? ' wiki-managed-workspace' : ''}`}>
        {managed && <label className="wiki-mobile-sections">{t('contentSections')}
          <select value={activeGroup} onChange={event => selectGroup(event.target.value as ContentGroup)}>
            {(Object.keys(contentGroups) as ContentGroup[]).map(group => <option key={group} value={group}>{cms(`group.${group}`)}</option>)}
          </select>
        </label>}
        <nav className="wiki-section-nav" aria-label={t('contentSections')}>
          {!managed && <p className="wiki-editor-progress muted">
            {ux('sectionProgress', {
              filled: sections.filter((section) => draft.content[section.key].length > 0).length,
              total: sections.length,
            })}
          </p>}
          {managed ? (Object.keys(contentGroups) as ContentGroup[]).map(group => (
            <button type="button" key={group} aria-current={group === activeGroup ? 'page' : undefined}
              onClick={() => selectGroup(group)}>
              {cms(`group.${group}`)}
            </button>
          )) : [
            ...(comparison ? ['comparison'] : []),
            'overview',
            ...sections.map((section) => section.key),
            'translations',
            'references',
          ]
            .filter((key) => editable || key !== 'references')
            .map((key) => {
              const section = sections.find((section) => section.key === key);
              const count = section
                ? draft.content[section.key].length
                : draft.content.university_translations.filter((row) => row.name.trim()).length;
              const missing = section ? sectionMissing(section, draft.content[section.key]) : 0;
              return (
                <button
                  type="button"
                  key={key}
                  aria-current={active === key ? 'page' : undefined}
                  onClick={() => setActive(key)}
                  title={
                    section
                      ? missing
                        ? ux('missing', { count: missing })
                        : count
                          ? ux('complete')
                          : ux('emptySection')
                      : undefined
                  }
                >
                  <span>
                    {key === 'comparison'
                      ? ux('compareRevision')
                      : key === 'translations'
                        ? v1('translations')
                        : key === 'references'
                          ? ux('tools')
                          : t('section.' + key)}
                  </span>
                  {section && <small data-missing={missing > 0}>{missing ? '!' : count || '—'}</small>}
                </button>
              );
            })}
        </nav>
        <div className="wiki-editor-content" id="wiki-editor-content">
          <div
            className="wiki-language-tabs"
            role="tablist"
            aria-label={ux('language')}
            hidden={['comparison', 'translations', 'references'].includes(active)}
          >
            {locales.map((value) => (
              <button
                type="button"
                role="tab"
                id={'wiki-language-' + value}
                key={value}
                aria-selected={language === value}
                tabIndex={language === value ? 0 : -1}
                aria-controls="wiki-language-content"
                onClick={() => setLanguage(value)}
                onKeyDown={(event) => {
                  const i = locales.indexOf(value);
                  const next =
                    event.key === 'ArrowRight'
                      ? (i + 1) % 3
                      : event.key === 'ArrowLeft'
                        ? (i + 2) % 3
                        : event.key === 'Home'
                          ? 0
                          : event.key === 'End'
                            ? 2
                            : null;
                  if (next !== null) {
                    event.preventDefault();
                    setLanguage(locales[next]);
                    document.getElementById('wiki-language-' + locales[next])?.focus();
                  }
                }}
              >
                {languages[value]}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="wiki-language-content" aria-labelledby={'wiki-language-' + language}>
            {comparison && <div hidden={active !== 'comparison'}>{comparison}</div>}
            {!managed && <div hidden={active !== 'translations'}>
              <WikiTranslations
                locale={locale}
                draft={draft}
                editable={editable}
                change={(next) => change(() => next)}
                available={translationAvailable}
              />
            </div>}
            {editable && (
              <details className="admin-panel wiki-section" open={!managed} hidden={managed ? activeGroup !== 'overview' : active !== 'references'}>
                <summary>{t('references')}</summary>
                <p className="muted">{t('referenceHint')}</p>
                <div className="wiki-grid">
                  {(['province', 'city', 'major'] as const).map((kind) => (
                    <ReferenceForm key={kind} locale={locale} kind={kind} references={references} />
                  ))}
                </div>
              </details>
            )}
            {managed && editable && activeGroup === 'programs' && <WikiMajorManagement locale={locale} majors={references.major} />}
            <form
              id="wiki-draft-form"
              className="admin-account-form wiki-editor"
              onSubmit={submit}
              noValidate
            >
              <fieldset disabled={!editable || (pending && saveMode !== 'auto')}>
                <div className="admin-panel wiki-section" id="wiki-overview" hidden={active !== 'overview'}>
                  <h2>{t('section.overview')}</h2>
                  <p className="muted">
                    {t('translationProgress', {
                      count: draft.content.university_translations.filter((row) => row.name.trim()).length,
                    })}
                  </p>
                  <div className="wiki-grid">
                    <label hidden={managed && result?.field !== 'slug' && result?.status !== 'duplicate'}>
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
                    {managed && <label className="wiki-checks">
                      <input type="checkbox" checked={draft.fields.featured_rank != null}
                        onChange={event => change(previous => ({...previous, fields: {...previous.fields,
                          featured_rank: event.target.checked ? previous.fields.featured_rank ?? 1 : null,
                        }}))} />{cms('featured')}
                    </label>}
                    {overviewFields.filter(field => !managed || !['display_order','featured_rank'].includes(field.key)).map((field) => (
                      <FieldControl
                        key={field.key}
                        field={field}
                        value={draft.fields[field.key]}
                        choices={choices(field)}
                        language={language}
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
                    {[language].map((language) => {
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
                  <details
                    className="admin-panel wiki-section"
                    key={section.key}
                    id={'wiki-' + section.key}
                    open={active === section.key}
                    hidden={managed ? !(contentGroups[activeGroup] as readonly string[]).includes(section.key) : active !== section.key}
                  >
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
                    {section.key === 'university_media' && editable && !managed && (
                      <p className="muted">{t('imageHint')}</p>
                    )}
                    {section.key === 'university_media' && managed && editable && (
                      <WikiMediaLibrary locale={locale} revision={target} expected={expected} dirty={dirty}
                        blocked={pending} images={draft.content.university_media} sources={draft.content.content_sources}
                        begin={() => {
                          if (saving.current) return false;
                          saving.current = true;
                          setMediaBusy(true);
                          return true;
                        }}
                        end={() => { saving.current = false; setMediaBusy(false); router.refresh(); }}
                        attached={(row, updatedAt) => {
                          setExpected(updatedAt);
                          setDraft(previous => {
                            const images = previous.content.university_media;
                            return {...previous,content:{...previous.content,university_media:
                              images.some(item => item.id === row.id) ? images.map(item => item.id === row.id ? row : item) : [...images,row],
                            }};
                          });
                        }} />
                    )}
                    {[...draft.content[section.key]]
                      .sort((a, b) =>
                        section.key === 'university_media' ? Number(a.position) - Number(b.position) : 0
                      )
                      .map((row, index) => (
                        <fieldset className="wiki-row" key={row.id} disabled={mediaBusy}>
                          <legend>
                            {section.key === 'university_media'
                              ? t('section.university_media') + ' ' + (index + 1)
                              : label(row[section.title], language).slice(0, 100) ||
                                t('untitled', { index: index + 1 })}
                          </legend>
                          {managed && section.key === 'university_media' && typeof row.asset_url === 'string' && row.asset_url && (
                            <Image unoptimized className="wiki-image-preview" src={row.asset_url} alt={label(row.alt_text, language)} width={320} height={180} />
                          )}
                          <div className="wiki-grid">
                            {section.fields
                              .filter(
                                (field) =>
                                  section.key !== 'university_media' ||
                                  !['asset_url', 'position', 'is_illustrative'].includes(field.key)
                              )
                              .map((field) => (
                                <FieldControl
                                  key={field.key}
                                  language={language}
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
                          {section.key === 'university_media' && (
                            <details className="wiki-media-advanced" open={managed && !row.asset_url ? true : undefined}>
                              <summary>{ux('advanced')}</summary>
                              <div className="wiki-grid">
                                {section.fields
                                  .filter((field) =>
                                    ['asset_url', 'position', 'is_illustrative'].includes(field.key)
                                  )
                                  .map((field) => (
                                    <FieldControl
                                      key={field.key}
                                      field={field}
                                      language={language}
                                      value={row[field.key] ?? null}
                                      choices={choices(field)}
                                      set={(value) =>
                                        setRows(
                                          section.key,
                                          draft.content[section.key].map((item) =>
                                          item.id === row.id ? { ...item, [field.key]: value,
                                            ...(managed && field.key === 'asset_url' ? {asset_id:null} : {}),
                                          } : item
                                          )
                                        )
                                      }
                                    />
                                  ))}
                              </div>
                            </details>
                          )}
                          {section.key === 'university_media' && editable && !managed && (
                            <WikiMediaUpload
                              locale={locale}
                              revision={record?.revision.id}
                              row={row}
                              sourceUrl={String(
                                draft.content.content_sources.find((source) => source.id === row.source_id)
                                  ?.url ?? ''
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
                              {managed && <Trash2 size={16} aria-hidden="true" />}{t('remove')}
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
                              section.key === 'university_media' && field.key === 'kind'
                                ? 'gallery'
                                : field.type === 'checks'
                                  ? []
                                  : field.type === 'boolean'
                                    ? false
                                    : field.key === 'position'
                                      ? Math.max(
                                          -1,
                                          ...draft.content[section.key].map((row) =>
                                            Number(row.position ?? 0)
                                          )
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
                        {managed && <Plus size={16} aria-hidden="true" />}{managed && section.key === 'university_media' ? cms('externalImage') : t('add')}
                      </button>
                    )}
                  </details>
                ))}
              </fieldset>
              {!immediatePublish && <Feedback result={result} />}
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
