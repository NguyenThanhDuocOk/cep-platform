import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { localPath, type Locale } from '@/i18n/config';
import { accountRoles, type QueryParams } from './account-data';
import { adminPageNumber, auditEvents, auditOutcomes, auditQuery, auditSources, getAuditHistory, getRoleCatalog, selectedRole } from './role-data';

function withQuery(path: string, values: Record<string, string>) {
  const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
  return query.size ? `${path}?${query}` : path;
}

async function Pagination({ locale, page, total, href }: { locale: Locale; page: number; total: number; href: (page: number) => string }) {
  const t = await getTranslations({ locale, namespace: 'accountAdmin' });
  if (page === 1 && total <= 20) return null;
  return <nav className="admin-account-pages" aria-label={t('pagination')}>
    {page > 1 && <Link className="button button-outline" href={href(page - 1)} prefetch={false}>{t('previous')}</Link>}
    <span>{t('page', { page })}</span>
    {page < 100000 && page * 20 < total && <Link className="button button-outline" href={href(page + 1)} prefetch={false}>{t('next')}</Link>}
  </nav>;
}

export async function RoleManagement({ locale, params }: { locale: Locale; params: QueryParams }) {
  const role = selectedRole(params);
  const page = adminPageNumber(params);
  const [result, t, common, portal] = await Promise.all([
    getRoleCatalog(role, page), getTranslations({ locale, namespace: 'roleAdmin' }),
    getTranslations({ locale, namespace: 'accountAdmin' }), getTranslations({ locale, namespace: 'portal' }),
  ]);
  if (result.state !== 'ready') return <p role="status" className="admin-panel">{common(`results.${result.state}`)}</p>;
  const current = result.data.roles.find(entry => entry.code === role);
  if (!current) return <p role="status" className="admin-panel">{common('results.failed')}</p>;
  const label = (code: string) => portal.has(`roles.${code}`) ? portal(`roles.${code}`) : code;
  const path = localPath(locale, '/admin/roles');

  return <>
    <section className="admin-panel">
      <nav className="admin-role-nav" aria-label={t('roleCatalog')}>
        {result.data.roles.map(entry => <Link className="admin-nav-link" href={withQuery(path, { role: entry.code })} prefetch={false}
          key={entry.code} aria-current={entry.code === role ? 'page' : undefined}>
          <span>{label(entry.code)}</span><span className="admin-account-badge">{t('roleCount', { count: entry.total })}</span>
        </Link>)}
      </nav>
    </section>
    <section className="admin-panel">
      <h2>{label(role)}</h2>
      <h3>{t('permissions')}</h3>
      {current.permissions.length ? <ul className="admin-permissions">
        {current.permissions.map(permission => <li key={permission}><code>{permission}</code></li>)}
      </ul> : <p className="muted">{t('emptyPermissions')}</p>}
      <h3 id="role-assignees">{t('assignedUsers', { count: current.total })}</h3>
      {result.data.users.length ? <ul className="admin-activity-list">
        {result.data.users.map(user => <li key={user.code}>
          <Link className="admin-audit-account-link" href={`${localPath(locale, `/admin/users/${user.code}`)}#account-roles`}
            prefetch={false}>{user.code}</Link><span>{user.display_name || common('unknown')}</span>
        </li>)}
      </ul> : <p className="muted">{t('emptyUsers')}</p>}
      <Pagination locale={locale} page={page} total={current.total} href={value => withQuery(path, { role, page: String(value) })}/>
      <p className="admin-role-audit-link"><Link className="button button-outline" href={withQuery(localPath(locale, '/admin/audit-logs'), { role })}
        prefetch={false}>{t('roleAudit')}</Link></p>
    </section>
  </>;
}

export async function AuditHistory({ locale, params }: { locale: Locale; params: QueryParams }) {
  const query = auditQuery(params);
  const [result, t, common, portal] = await Promise.all([
    getAuditHistory(query), getTranslations({ locale, namespace: 'roleAdmin' }),
    getTranslations({ locale, namespace: 'accountAdmin' }), getTranslations({ locale, namespace: 'portal' }),
  ]);
  const path = localPath(locale, '/admin/audit-logs');
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  const roleLabel = (code: string) => portal.has(`roles.${code}`) ? portal(`roles.${code}`) : code;
  const accountCode = (code: string | null) => code
    ? <Link className="admin-audit-account-link" href={localPath(locale, `/admin/users/${code}`)} prefetch={false}>{code}</Link>
    : <span className="muted">{t('unknownSubject')}</span>;
  const filters = [
    { name: 'source', label: t('source'), value: query.source_filter, options: auditSources.map(value => [value, t(`sources.${value}`)]) },
    { name: 'event', label: t('action'), value: query.event_filter, options: auditEvents.map(value => [value, t(`events.${value}`)]) },
    { name: 'role', label: common('role'), value: query.role_filter, options: accountRoles.map(value => [value, roleLabel(value)]) },
    { name: 'outcome', label: t('outcome'), value: query.outcome_filter, options: auditOutcomes.map(value => [value, common(`outcomes.${value}`)]) },
  ];

  return <>
    <section className="admin-panel">
      <form className="admin-account-filters" action={path}>
        <label>{common('search')}<input type="search" name="q" defaultValue={query.search} maxLength={254} placeholder={t('auditSearch')}/></label>
        {filters.map(filter => <label key={filter.name}>{filter.label}<select name={filter.name} defaultValue={filter.value}>
          <option value="">{common('all')}</option>
          {filter.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>)}
        <button className="button button-outline">{common('apply')}</button>
      </form>
    </section>
    {result.state !== 'ready' ? <p role="status" className="admin-panel">{common(`results.${result.state}`)}</p> : <section className="admin-panel">
      <h2 id="audit-events">{t('auditTotal', { count: result.data.total })}</h2>
      {!result.data.items.length ? <p className="muted">{t('emptyAudit')}</p> : <div className="admin-table-scroll" role="region" aria-labelledby="audit-events" tabIndex={0}>
        <table className="admin-account-table admin-audit-table">
          <thead><tr>
            {['date', 'action', 'actor', 'target', 'change', 'outcome'].map(key => <th scope="col" key={key}>{t(key)}</th>)}
          </tr></thead>
          <tbody>{result.data.items.map(event => <tr key={`${event.source}-${event.id}`}>
            <td><time dateTime={event.created_at}>{date.format(new Date(event.created_at))}</time></td>
            <td>{t(`events.${event.event}`)}<small className="muted">{t(`sources.${event.source}`)} · {t(`entities.${event.entity}`)}</small></td>
            <td>{accountCode(event.actor_code)}</td>
            <td>{accountCode(event.target_code)}</td>
            <td>
              {event.role_code && <span>{roleLabel(event.role_code)}</span>}
              {event.permission_code && <code>{event.permission_code}</code>}
              {event.fields.length > 0 && <span>{event.fields.join(', ')}</span>}
              {event.reason ? <small>{event.reason}</small> : <small className="muted">{t('noReason')}</small>}
            </td>
            <td>{common(`outcomes.${event.outcome}`)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <Pagination locale={locale} page={query.page_number} total={result.data.total} href={page => withQuery(path, {
        q: query.search, source: query.source_filter, event: query.event_filter, role: query.role_filter,
        outcome: query.outcome_filter, page: String(page),
      })}/>
    </section>}
  </>;
}
