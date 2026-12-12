import 'server-only';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { localPath, type Locale } from '@/i18n/config';
import { readUserContext } from '@/features/auth/session';
import type { QueryParams } from './account-data';
import { WikiEditor } from './wiki-editor';
import { WikiImport } from './wiki-import';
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
  const [session, t] = await Promise.all([
    readUserContext(),
    getTranslations({ locale, namespace: 'wikiCms' }),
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
    const [response, city, province, major] = await Promise.all([
      slug ? client.rpc('wiki_get_revision', { school_slug: slug, revision: selected ?? null }) : null,
      readReferences('city'),
      readReferences('province'),
      readReferences('major'),
    ]);
    const error = response?.error || city.error || province.error || major.error;
    if (error) return errorPanel(error.code);
    if (slug && !response?.data) notFound();
    const references = { city: city.rows, province: province.rows, major: major.rows };
    const record: RecordDetail | undefined = response?.data ?? undefined;
    if (record) record.content = { ...emptyDraft().content, ...record.content };
    if (record) record.revision.translation_state = JSON.stringify(record.revision.translation_state ?? {});
    const revision = record?.versions.find((version) => version.id === record.revision.id);
    const state = revision && versionStatus(revision);
    const operations: (Operation | 'copy')[] = [];
    if (edit && state === 'draft') operations.push('submit');
    if (
      record &&
      edit &&
      revision?.id === record.versions[0].id &&
      !record.versions.some((version) => ['draft', 'pending_review'].includes(version.status))
    )
      operations.push('copy');
    if (permissions.includes('wiki.publish') && record && !record.contributor) {
      if (state === 'pending_review') operations.push('approve', 'reject');
      if (state === 'approved') operations.push('publish', 'reject');
    }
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
        <h2>{create ? t('create') : label(names, locale) || slug}</h2>
        {record && state && (
          <section className="admin-panel">
            <h3>{t('versions')}</h3>
            <ul className="admin-activity-list">
              {record.versions.map((version) => (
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
                    {t('version', { version: version.version_no })} · {t(`status.${versionStatus(version)}`)}
                  </Link>
                  {version.id === record.published && (
                    <span className="admin-account-badge" data-positive="true">
                      {t('live')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {record.contributor &&
              permissions.includes('wiki.publish') &&
              revision?.status === 'pending_review' && <p className="muted">{t('separation')}</p>}
          </section>
        )}
        <WikiEditor
          key={revision?.id ?? 'create'}
          locale={locale}
          existingSlug={slug}
          record={record}
          references={references}
          editable={edit && (create || state === 'draft')}
          operations={operations}
          created={value(query, 'saved') === '1'}
        />
        {record && (
          <section className="admin-panel">
            <h2>{t('history')}</h2>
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
                    <small>{event.actor_id ?? '—'}</small>
                    {event.note && <small>{event.note}</small>}
                  </div>
                  <time dateTime={event.created_at}>{formatDate.format(new Date(event.created_at))}</time>
                </li>
              ))}
            </ul>
          </section>
        )}
      </>
    );
  }

  const search = value(query, 'q')?.trim().slice(0, 150) ?? '';
  const rawStatus = value(query, 'status');
  const status = statuses.find((item) => item === rawStatus) ?? '';
  const rawCity = value(query, 'city');
  const city = rawCity && wikiId.test(rawCity) ? rawCity : '';
  const requested = Number(value(query, 'page'));
  const [response, cities] = await Promise.all([
    client.rpc('wiki_list_universities', {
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
      {edit && <WikiImport locale={locale} />}
      <section className="admin-panel">
        <div className="wiki-list-heading">
          <h2>{t('universities')}</h2>
          {edit && (
            <Link className="button button-primary" href={path + '?create=1'}>
              {t('create')}
            </Link>
          )}
        </div>
        <form className="admin-account-filters" action={path}>
          <label>
            {t('search')}
            <input type="search" name="q" maxLength={150} defaultValue={search} />
          </label>
          <label>
            {t('state')}
            <select name="status" defaultValue={status}>
              <option value="">{t('all')}</option>
              {statuses.map((state) => (
                <option value={state} key={state}>
                  {t(`status.${state}`)}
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
                        <span className="admin-account-badge" data-positive={state === 'published'}>
                          {t(`status.${state}`)}
                        </span>
                        {item.published_revision_id && state !== 'published' && <div>{t('live')}</div>}
                      </td>
                      <td>{item.version_no}</td>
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
    </>
  );
}
