import 'server-only';
import Link from 'next/link';
import { localPath } from '@/i18n/config';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/config';
import { accountKeys, wikiKeys, type DashboardData } from './dashboard-data';

export async function DashboardMetrics({ locale, metrics, showPlatform, wikiPage }: {
  locale: Locale; metrics: Promise<DashboardData>; showPlatform: boolean; wikiPage: boolean;
}) {
  const [data, t] = await Promise.all([
    metrics,
    getTranslations({ locale, namespace: 'admin' }),
  ]);
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  const platform = data.platform;
  const wiki = data.wiki;

  return <>
    {showPlatform && <section className="admin-panel" aria-labelledby="admin-account-metrics">
      <h2 id="admin-account-metrics">{t('accountOverview')}</h2>
      {platform.status === 'ready' ? <>
        <p className="admin-metric-note muted">{t('accountScope')}</p>
        <dl className="admin-metrics">
          {accountKeys.map(key => <div key={key}><dt>{t(`accounts.${key}`)}</dt><dd>{number.format(platform.value.counts[key])}</dd></div>)}
        </dl>
      </> : <p className="data-callout" role="status">{t(`metricStates.${platform.status}`)}</p>}
    </section>}
    <section className={wikiPage?'admin-panel wiki-metrics-compact':'admin-panel'} aria-labelledby="admin-wiki-metrics">
      <h2 id="admin-wiki-metrics">{wikiPage ? t('wikiRevisions') : t('pages.wiki')}</h2>
      {wiki.status === 'ready' ? <>
        <p className="admin-metric-note muted">{t('countScope')}</p>
        <dl className="admin-metrics">
          {wikiKeys.map(key => <div key={key}><dt>{t(`counts.${key}`)}</dt><dd>{wikiPage?
            <Link href={localPath(locale,'/admin/wiki')+'?status='+({universities:'',published:'published',pending_review:'pending_review',draft:'draft'}[key])}>{number.format(wiki.value[key])}</Link>
            :number.format(wiki.value[key])}</dd></div>)}
        </dl>
      </> : <p className="data-callout" role="status">{t(`metricStates.${wiki.status}`)}</p>}
    </section>
    {showPlatform && platform.status === 'ready' && <div className="admin-activity">
      <section className="admin-panel" aria-labelledby="admin-recent-registrations">
        <h2 id="admin-recent-registrations">{t('recentRegistrations')}</h2>
        {platform.value.registrations.length ? <ul className="admin-activity-list">
          {platform.value.registrations.map((registration, index) => <li key={`${registration.at}-${index}`}>
            <span>{registration.name?.trim() || t('unnamedAccount')} <small className="muted">{t(registration.verified ? 'verifiedEmail' : 'unverifiedEmail')}</small></span>
            <time dateTime={registration.at}>{date.format(new Date(registration.at))}</time>
          </li>)}
        </ul> : <p className="muted">{t('noRegistrations')}</p>}
      </section>
      <section className="admin-panel" aria-labelledby="admin-recent-rbac">
        <h2 id="admin-recent-rbac">{t('recentRbac')}</h2>
        {platform.value.audit.length ? <ul className="admin-activity-list">
          {platform.value.audit.map((entry, index) => <li key={`${entry.at}-${index}`}>
            <span>{t(`auditActions.${entry.action}`)} <small className="muted">{t(`auditEntities.${entry.entity}`)}</small></span>
            <time dateTime={entry.at}>{date.format(new Date(entry.at))}</time>
          </li>)}
        </ul> : <p className="muted">{t('noAudit')}</p>}
      </section>
    </div>}
  </>;
}
