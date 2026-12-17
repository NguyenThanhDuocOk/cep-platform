import 'server-only';
import Link from 'next/link';
import { Eye, Pencil, Plus } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { localPath, type Locale } from '@/i18n/config';
import { readUserContext } from '@/features/auth/session';
import type { QueryParams } from './account-data';
import { WikiEditor } from './wiki-editor';
import { WikiImport } from './wiki-import';
import { WikiLifecycleActions } from './wiki-lifecycle-actions';
import { WikiRevisionComparison } from './wiki-content-preview';
import {
  emptyDraft,
  label,
  statuses,
  versionStatus,
  wikiId,
  type ListResult,
  type Operation,
  type RecordDetail,
  type Reference,
  type References,
  type WikiStatus,
} from './wiki-model';

const value = (query: QueryParams, name: string) =>
  typeof query[name] === 'string' ? query[name] : undefined;

export async function WikiManagement({
  locale,
  query,
  slug,
  permissions,
}: {
  locale: Locale;
  query: QueryParams;
  slug?: string;
  permissions: readonly string[];
}) {
  const [session, t, ux, cms] = await Promise.all([
    readUserContext(),
    getTranslations({ locale, namespace: 'wikiCms' }),
    getTranslations({ locale, namespace: 'wikiUx' }),
    getTranslations({ locale, namespace: 'wikiManage' }),
  ]);
  if (!session)
    return (
      <p className="admin-panel" role="alert">
        {t('result.denied')}
      </p>
    );
  const { client } = session;
  const path = localPath(locale, '/admin/wiki');
  const edit = permissions.includes('wiki.edit');
  const { data: capabilities } = await client.rpc('wiki_v1_capabilities');
  const managed = capabilities?.contentManagement === true;
  const filters = managed ? ['draft', 'published', 'hidden', 'trash'] as const : statuses;
  const create = !slug && value(query, 'create') === '1';
  const errorPanel = (code?: string) => (
    <p className="admin-panel" role="alert">
      {t(code === 'PGRST202' ? 'result.unavailable' : code === '42501' ? 'result.denied' : 'result.failed')}
    </p>
  );

  async function readReferences(kind: keyof References) {
    const rows: Reference[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await client
        .from({ city: 'cities', province: 'provinces', major: 'majors' }[kind])
        .select('id,code,names')
        .order('code')
        .range(offset, offset + 499);
      if (error) return { rows, error };
      rows.push(...data);
      if (data.length < 500) return { rows, error: null };
    }
  }

  if (slug || create) {
    if (create && !edit) notFound();
    const selected = value(query, 'revision');
    if (selected && !wikiId.test(selected)) notFound();
    const [response, city, province, major, visibility] = await Promise.all([
      slug ? client.rpc('wiki_get_revision', { school_slug: slug, revision: selected ?? null }) : null,
      readReferences('city'),
      readReferences('province'),
      readReferences('major'),
      slug && managed ? client.rpc('wiki_content_visibility', { school_slug: slug }) : null,
    ]);
    const error = response?.error || visibility?.error || city.error || province.error || major.error;
    if (error) return errorPanel(error.code);
    if (slug && !response?.data) notFound();
    const references = { city: city.rows, province: province.rows, major: major.rows };
    const record: RecordDetail | undefined = response?.data ?? undefined;
    const canDecide = (!managed || !edit) && visibility?.data !== 'trash' && permissions.includes('wiki.publish') &&
      !!record && (!record.contributor || capabilities?.selfReview === true);
    if (record) record.content = { ...emptyDraft().content, ...record.content };
    if (record) record.revision.translation_state = JSON.stringify(record.revision.translation_state ?? {});
    const revision = record?.versions.find((version) => version.id === record.revision.id);
    const state = revision && versionStatus(revision);
    const latest = !!record && revision?.id === record.versions[0]?.id;
    const trashed = visibility?.data === 'trash';
    const currentState = trashed ? 'trash' : state === 'draft' || state === 'pending_review' || state === 'approved'
      ? 'draft' : state === 'published' ? 'published' : 'hidden';
    const statusLabel = managed && latest ? cms(`state.${currentState}`) : undefined;
    const operations: (Operation | 'copy')[] = [];
    if (!managed && edit && state === 'draft') operations.push('submit');
    if (
      record &&
      !managed &&
      edit &&
      revision?.id === record.versions[0].id &&
      !record.versions.some((version) => ['draft', 'pending_review'].includes(version.status))
    )
      operations.push('copy');
    if (canDecide) {
      if (state === 'pending_review') operations.push('approve', 'reject');
      if (state === 'approved') operations.push('publish', 'reject');
    }
    const comparison =
      record &&
      canDecide &&
      record.published &&
      record.published !== record.revision.id
        ? await client.rpc('wiki_get_revision', { school_slug: slug, revision: record.published })
        : null;
    const before = comparison?.data as RecordDetail | undefined;
    if (before) before.content = { ...emptyDraft().content, ...before.content };
    const decision = record?.history.find(
      (event) => event.to_status === 'rejected' || event.to_status === 'published'
    );
    const rejection = decision?.to_status === 'rejected' && decision.note ? decision : undefined;
    const detailPath = path + slug + '/';
    const names = Object.fromEntries(
      record?.content.university_translations.map((row) => [row.locale, row.name]) ?? []
    );
    const formatDate = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Ho_Chi_Minh',
    });

    return (
      <>
        <div className="admin-quick-actions">
          <Link className="button button-outline" href={path}>
            {t('back')}
          </Link>
          {slug && record?.published && (
            <Link
              className="button button-outline"
              prefetch={false}
              href={localPath(locale, '/schools/' + slug)}
            >
              {t('publicPage')}
            </Link>
          )}
        </div>
        <h1 className="wiki-page-title">{create ? t('create') : label(names, locale) || slug}</h1>
        {record?.published && value(query, 'published') === '1' && <p className="data-callout" role="status">{cms('websiteUpdated')}</p>}
        {managed && edit && latest && record && slug && (
          <WikiLifecycleActions key={record.revision.updated_at} locale={locale} slug={slug} id={record.revision.id}
            updated={record.revision.updated_at} actions={trashed ? ['restore'] : [
              ...(state !== 'draft' ? ['edit'] as const : []),
              ...(record.published ? ['hide'] as const : []), 'trash',
            ]} />
        )}
        {record && state && (
          <section className="wiki-version-strip">
            <details>
              <summary>{ux('revisionHistory')}</summary>
              <ul className="admin-activity-list">
                {record.versions
                  .filter((version) => version.id !== revision?.id)
                  .map((version) => (
                    <li key={version.id}>
                      <Link
                        className="text-link"
                        aria-current={version.id === revision?.id ? 'page' : undefined}
                        href={
                          version.id === record.versions[0].id
                            ? detailPath
                            : detailPath + '?revision=' + version.id
                        }
                      >
                        {t('version', { version: version.version_no })} ·{' '}
                        {t(`status.${versionStatus(version)}`)}
                      </Link>
                      {version.id === record.published && (
                        <span className="admin-account-badge" data-positive="true">
                          {t('live')}
                        </span>
                      )}
                    </li>
                  ))}
              </ul>
            </details>
            <Link
              className="text-link"
              href={
                record.revision.id === record.versions[0].id
                  ? detailPath
                  : detailPath + '?revision=' + record.revision.id
              }
              aria-current="page"
            >
              {t('version', { version: record.revision.version_no })} · {statusLabel ?? t('status.' + state)}
            </Link>
            {record.published && (record.published === record.revision.id || (managed && latest)) && (
              <span className="admin-account-badge">{t('live')}</span>
            )}
            {!managed && record.contributor &&
              !canDecide && permissions.includes('wiki.publish') &&
              revision?.status === 'pending_review' && <p className="muted">{t('separation')}</p>}
          </section>
        )}
        {rejection && (
          <aside className="data-callout wiki-rejection">
            <strong>{ux('rejection')}</strong>
            <p>{rejection.note}</p>
          </aside>
        )}
        <WikiEditor
          key={revision?.id ?? 'create'}
          locale={locale}
          existingSlug={slug}
          record={record}
          references={references}
          managed={managed}
          editable={edit && !trashed && (create || (state === 'draft' && (!managed || latest)))}
          immediatePublish={edit && !trashed && capabilities?.immediatePublish === true &&
            (create || ((!managed || latest) && (state === 'draft' || state === 'pending_review' || state === 'approved')))}
          operations={operations}
          created={value(query, 'saved') === '1'}
          translationAvailable={!!process.env.CEP_WIKI_TRANSLATE_URL}
          comparison={
            record &&
            canDecide &&
            (state === 'pending_review' || state === 'approved') &&
            (comparison?.error ? (
              <p role="alert" className="data-callout">
                {t('result.failed')}
              </p>
            ) : (
              <WikiRevisionComparison
                locale={locale}
                references={references}
                before={before ? { fields: before.revision, content: before.content } : undefined}
                after={{ fields: record.revision, content: record.content }}
              />
            ))
          }
        />
        {record && (
          <details className="admin-panel wiki-history">
            <summary>
              {t('history')} ({record.history.length})
            </summary>
            <ul className="admin-activity-list">
              {record.history.map((event) => (
                <li key={event.id}>
                  <div>
                    {event.to_status ? t(`status.${event.to_status}`) : t(`event.${event.action}`)}
                    {event.entity_table && (
                      <small>
                        {t(
                          event.entity_table === 'university_revisions' ||
                            event.entity_table === 'university_translations'
                            ? 'section.overview'
                            : `section.${event.entity_table}`
                        )}
                      </small>
                    )}
                    <small title={event.actor_id ?? undefined}>
                      {event.actor_id === session.user.id ? ux('you') : ux('otherStaff')}
                    </small>
                    {event.note && <small>{cms.has(event.note) ? cms(event.note) : event.note}</small>}
                  </div>
                  <time dateTime={event.created_at}>{formatDate.format(new Date(event.created_at))}</time>
                </li>
              ))}
            </ul>
          </details>
        )}
      </>
    );
  }

  const search = value(query, 'q')?.trim().slice(0, 150) ?? '';
  const rawStatus = value(query, 'status');
  const status =
    filters.find((item) => item === rawStatus) ?? (rawStatus === undefined && !edit && !managed ? 'pending_review' : '');
  const rawCity = value(query, 'city');
  const city = rawCity && wikiId.test(rawCity) ? rawCity : '';
  const requested = Number(value(query, 'page'));
  const [response, cities] = await Promise.all([
    client.rpc(managed ? 'wiki_list_content' : 'wiki_list_universities', {
      search,
      state: status || null,
      city: city || null,
      requested_page: Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, 2147483647) : 1,
    }),
    readReferences('city'),
  ]);
  const error = response.error || cities.error;
  if (error || !response.data) return errorPanel(error?.code);
  const { items, page, total } = response.data as ListResult;
  const lastPage = Math.max(1, Math.ceil(total / 20));
  const pageHref = (n: number) =>
    path + '?' + new URLSearchParams({ q: search, status, city, page: String(n) }).toString();

  return (
    <>
      <section className="admin-panel">
        <div className="wiki-list-heading">
          <h2>{t('universities')}</h2>
          {edit && (
            <Link className="button button-primary" href={path + '?create=1'}>
              <Plus size={18} aria-hidden="true" />{t('create')}
            </Link>
          )}
        </div>
        <nav className="wiki-queue-tabs" aria-label={t('state')}>
          {(managed ? ['', ...filters] : ['', 'draft', 'pending_review', 'approved', 'published']).map((state) => (
            <Link
              key={state}
              aria-current={state === status ? 'page' : undefined}
              href={path + '?' + new URLSearchParams({ q: search, city, status: state }).toString()}
            >
              {state ? managed ? cms(`state.${state}`) : t('status.' + state) : ux('allUniversities')}
            </Link>
          ))}
        </nav>
        <form className="admin-account-filters" action={path}>
          <label>
            {t('search')}
            <input type="search" name="q" maxLength={150} defaultValue={search} />
          </label>
          <label>
            {t('state')}
            <select name="status" defaultValue={status}>
              <option value="">{t('all')}</option>
              {filters.map((state) => (
                <option value={state} key={state}>
                  {managed ? cms(`state.${state}`) : t(`status.${state}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('field.city_id')}
            <select name="city" defaultValue={city}>
              <option value="">{t('all')}</option>
              {cities.rows.map((row) => (
                <option key={row.id} value={row.id}>
                  {label(row.names, locale)}
                </option>
              ))}
            </select>
          </label>
          <button className="button button-outline">{t('filter')}</button>
        </form>
        {!items.length ? (
          <p className="muted wiki-empty">{t('empty')}</p>
        ) : (
          <div className="admin-table-scroll" tabIndex={0} aria-label={t('universities')}>
            <table className="admin-account-table">
              <thead>
                <tr>
                  {['field.name', 'field.city_id', 'state', 'versionHeading'].map((key) => (
                    <th scope="col" key={key}>
                      {t(key)}
                    </th>
                  ))}
                  {managed && <th scope="col">{cms('actions')}</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const city = cities.rows.find((row) => row.id === item.city_id);
                  const state: WikiStatus = versionStatus(item);
                  return (
                    <tr key={item.id}>
                      <td>
                        <Link href={path + item.slug + '/'} prefetch={false}>
                          {label(item.names, locale) || item.slug}
                        </Link>
                        <br />
                        <small>{item.slug}</small>
                      </td>
                      <td>{label(city?.names, locale) || '—'}</td>
                      <td>
                        <span className="admin-account-badge" data-positive={(item.cms_state ?? state) === 'published'}>
                          {item.cms_state ? cms(`state.${item.cms_state}`) : t(`status.${state}`)}
                        </span>
                        {!managed && item.published_revision_id && state !== 'published' && <div>{t('live')}</div>}
                        {managed && item.cms_state === 'published' && item.status === 'draft' && <div><small>{cms('state.draft')}</small></div>}
                      </td>
                      <td>{item.version_no}</td>
                      {managed && <td><div className="wiki-row-actions">
                        {item.cms_state !== 'trash' && edit && item.status === 'draft' && (
                          <Link className="button button-outline wiki-icon-action" href={path + item.slug + '/'} aria-label={cms('edit')} title={cms('edit')}><Pencil size={17} aria-hidden="true" /></Link>
                        )}
                        {item.cms_state === 'published' && <Link className="button button-outline wiki-icon-action" prefetch={false}
                          href={localPath(locale, '/schools/' + item.slug)} aria-label={cms('viewPublic')} title={cms('viewPublic')}><Eye size={17} aria-hidden="true" /></Link>}
                        {edit && <WikiLifecycleActions key={item.updated_at} locale={locale} slug={item.slug} id={item.id} updated={item.updated_at} compact
                          actions={item.cms_state === 'trash' ? ['restore'] : [
                            ...(item.status !== 'draft' ? ['edit'] as const : []),
                            ...(item.cms_state === 'published' ? ['hide'] as const : []), 'trash',
                          ]} />}
                      </div></td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <nav className="admin-account-pages" aria-label={t('universities')}>
          {page > 1 && <Link href={pageHref(page - 1)}>{t('previous')}</Link>}
          <span>{t('page', { page, lastPage, total })}</span>
          {page < lastPage && <Link href={pageHref(page + 1)}>{t('next')}</Link>}
        </nav>
      </section>
      {edit && status !== 'trash' && <WikiImport locale={locale} />}
    </>
  );
}
