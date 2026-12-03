import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { localPath, type Locale } from '@/i18n/config';
import { accountQuery, accountRoles, placeholderMailbox, getAccount, listAccounts, type Account, type QueryParams } from './account-data';
import { AccountForm, CopyAccountId, RoleChangeForm } from './account-forms';

export async function AccountManagement({locale,params,code,actor}:{locale:Locale;params:QueryParams;code?:string;actor:string}) {
  const [t,portal,roleAdmin]=await Promise.all([getTranslations({locale,namespace:'accountAdmin'}),getTranslations({locale,namespace:'portal'}),getTranslations({locale,namespace:'roleAdmin'})]);
  const base=localPath(locale,'/admin/users');
  const date=(value:string|null)=>value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(value)):t('unknown');
  const roles=(account:Account)=>account.roles.map(role=>accountRoles.some(item=>item===role)?portal('roles.'+role):role).join(', ') || t('unknown');
  const status=(account:Account)=>t(account.locked||account.auth_banned?'locked':'active');
  const verification=(account:Account)=>t(account.verified?'verified':'unverified');
  if(code){
    const result=await getAccount(code);
    if(result.state!=='ready') return <p role="status" className="admin-panel">{t('results.'+result.state)}</p>;
    const account=result.data;
    if(!account) return <p className="admin-panel">{t('missing')} <Link href={base}>{t('back')}</Link></p>;
    const formAccount = { code: account.code, display_name: account.display_name, locale: account.locale };
    const target = { id: account.id, code: account.code };
    const staffRoles = accountRoles.filter(role => role !== 'student').map(code => ({ code, label: portal(`roles.${code}`) }));
    const assigned = staffRoles.filter(role => account.roles.includes(role.code));
    const available = staffRoles.filter(role => !account.roles.includes(role.code));
    const canGrant = account.verified && !account.locked && !account.auth_banned;
    return <>
      <Link className="button button-outline admin-page-action" href={base}>{t('back')}</Link>
      <section className="admin-panel"><h2>{account.code}</h2>
        <dl className="admin-account-details">
          <div><dt>{t('name')}</dt><dd>{account.display_name||t('unknown')}</dd></div>
          <div><dt>{t('email')}</dt><dd>{account.email}</dd></div>
          <div><dt>{t('role')}</dt><dd>{roles(account)}</dd></div>
          <div><dt>{t('verification')}</dt><dd>{verification(account)}</dd></div>
          <div><dt>{t('status')}</dt><dd>{status(account)}</dd></div>
          <div><dt>{t('registered')}</dt><dd>{date(account.created_at)}</dd></div>
          <div><dt>{t('lastSignIn')}</dt><dd>{date(account.last_sign_in_at)}</dd></div>
          <div><dt>{t('language')}</dt><dd>{({vi:'Tiếng Việt',en:'English','zh-cn':'简体中文'} as Record<string,string>)[account.locale??'']||t('unknown')}</dd></div>
        </dl>
        <details><summary>{t('technical')}</summary><p className="admin-uuid">{account.id} <CopyAccountId id={account.id}/></p></details>
      </section>
      <section className="admin-panel" id="account-roles">
        <h2>{roleAdmin('assignedRoles')}</h2>
        <p>{roles(account)}</p>
        {account.id === actor ? <p className="muted">{roleAdmin('self')}</p> : <div className="admin-role-changes">
          {canGrant && available.length > 0 && <RoleChangeForm locale={locale} target={target} grant options={available}/>}
          {!canGrant && <p className="muted">{roleAdmin('restricted')}</p>}
          {assigned.length > 0 && <RoleChangeForm locale={locale} target={target} grant={false} options={assigned}/>}
        </div>}
        <p className="admin-role-audit-link"><Link className="button button-outline" prefetch={false}
          href={`${localPath(locale, '/admin/audit-logs')}?q=${encodeURIComponent(account.code)}`}>{roleAdmin('accountAudit')}</Link></p>
      </section>
      <section className="admin-panel"><h2>{t('profile')}</h2><AccountForm locale={locale} action="profile" account={formAccount}/></section>
      <section className="admin-panel"><h2>{t('restrictions')}</h2>
        {account.id===actor?<p className="muted">{t('self')}</p>:account.auth_banned?<p className="muted">{t('externalBan')}</p>:<AccountForm locale={locale} action={account.locked?'unlock':'lock'} account={formAccount}/>}
      </section>
      <section className="admin-panel"><h2>{t('recovery')}</h2>
        {account.locked||account.auth_banned?<p className="muted">{t('lockedRecovery')}</p>:placeholderMailbox.test(account.email)?<p className="muted">{t('results.mailbox')}</p>:<AccountForm locale={locale} action="recovery" account={formAccount}/>}
      </section>
      <section className="admin-panel"><h2>{t('history')}</h2>
        {!account.history.length?<p className="muted">{t('emptyHistory')}</p>:<ul className="admin-activity-list">{account.history.map((entry,index)=><li key={index}><div><strong>{t('events.'+entry.action)}</strong> · {t('outcomes.'+entry.outcome)}<small>{entry.actor_code||t('unknown')} · {entry.fields.join(', ')} · {entry.reason}</small></div><time>{date(entry.created_at)}</time></li>)}</ul>}
      </section>
    </>;
  }
  const query=accountQuery(params);
  const result=await listAccounts(query);
  const pageLink=(page:number)=>base+'?'+new URLSearchParams({q:query.search,role:query.role_filter,verification:query.verification,status:query.status_filter,sort:query.sort_order,page:String(page)}).toString();
  return <>
    <section className="admin-panel">
      <form className="admin-account-filters" action={base}>
        <label>{t('search')}<input type="search" name="q" defaultValue={query.search} maxLength={254} placeholder={t('searchHint')}/></label>
        <label>{t('role')}<select name="role" defaultValue={query.role_filter}><option value="">{t('all')}</option>{accountRoles.map(role=><option key={role} value={role}>{portal('roles.'+role)}</option>)}</select></label>
        <label>{t('verification')}<select name="verification" defaultValue={query.verification}><option value="">{t('all')}</option><option value="verified">{t('verified')}</option><option value="unverified">{t('unverified')}</option></select></label>
        <label>{t('status')}<select name="status" defaultValue={query.status_filter}><option value="">{t('all')}</option><option value="active">{t('active')}</option><option value="locked">{t('locked')}</option></select></label>
        <label>{t('sort')}<select name="sort" defaultValue={query.sort_order}>{['newest','oldest','name','code'].map(key=><option key={key} value={key}>{t(key)}</option>)}</select></label>
        <button className="button button-outline">{t('apply')}</button>
      </form>
    </section>
    {result.state!=='ready'?<p role="status" className="admin-panel">{t('results.'+result.state)}</p>:<>
      <section className="admin-panel">
        <h2 id="admin-accounts-total">{t('total',{count:result.data.total})}</h2>
        {!result.data.items.length?<p className="muted">{t('empty')}</p>:<div className="admin-table-scroll" role="region" aria-labelledby="admin-accounts-total" tabIndex={0}><table className="admin-account-table"><thead><tr>{['code','name','email','role','registered','verification','status'].map(key=><th key={key} scope="col">{t(key)}</th>)}</tr></thead>
          <tbody>{result.data.items.map(account=><tr key={account.code}><td><Link href={localPath(locale,'/admin/users/'+account.code)} prefetch={false}>{account.code}</Link></td><td>{account.display_name||t('unknown')}</td><td>{account.email}</td><td>{roles(account)}</td><td>{date(account.created_at)}</td><td><span className="admin-account-badge" data-positive={account.verified}>{verification(account)}</span></td><td><span className="admin-account-badge" data-positive={!account.locked&&!account.auth_banned}>{status(account)}</span></td></tr>)}</tbody></table></div>}
        <nav className="admin-account-pages" aria-label={t('pagination')}>{query.page_number>1&&<Link className="button button-outline" href={pageLink(query.page_number-1)}>{t('previous')}</Link>}<span>{t('page',{page:query.page_number})}</span>{query.page_number*20<result.data.total&&<Link className="button button-outline" href={pageLink(query.page_number+1)}>{t('next')}</Link>}</nav>
      </section>
      <section className="admin-panel"><h2>{t('create')}</h2><AccountForm locale={locale} action="create"/></section>
    </>}
  </>;
}
