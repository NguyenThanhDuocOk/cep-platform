export const wikiKeys = ['universities', 'published', 'pending_review', 'draft'] as const;
export const accountKeys = ['total', 'verified', 'students', 'staff'] as const;
const auditEntities = ['roles', 'permissions', 'role_permissions', 'user_roles'] as const;
const auditActions = ['INSERT', 'UPDATE', 'DELETE'] as const;

type Counts<Key extends string> = Record<Key, number>;
export type WikiCounts = Counts<(typeof wikiKeys)[number]>;
type Registration = { at: string; name: string | null; verified: boolean };
type AuditEntry = { at: string; entity: (typeof auditEntities)[number]; action: (typeof auditActions)[number] };
export type PlatformOverview = { counts: Counts<(typeof accountKeys)[number]>; registrations: Registration[]; audit: AuditEntry[] };
type MetricError = 'denied' | 'unavailable' | 'failed';
export type Metric<Value> = { status: 'ready'; value: Value } | { status: MetricError };
export type DashboardData = { platform: Metric<PlatformOverview>; wiki: Metric<WikiCounts> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function readCounts<Key extends string>(value: unknown, keys: readonly Key[]): value is Counts<Key> {
  return isRecord(value) && keys.every(key => {
    const count = value[key];
    return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0;
  });
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isRegistration(value: unknown): value is Registration {
  return isRecord(value) && isDate(value.at) && (typeof value.name === 'string' || value.name === null)
    && typeof value.verified === 'boolean';
}

function isAuditEntry(value: unknown): value is AuditEntry {
  return isRecord(value) && isDate(value.at) && auditEntities.some(entity => entity === value.entity)
    && auditActions.some(action => action === value.action);
}

function isPlatform(value: unknown): value is PlatformOverview {
  return isRecord(value) && readCounts(value.counts, accountKeys)
    && Array.isArray(value.registrations) && value.registrations.length <= 5 && value.registrations.every(isRegistration)
    && Array.isArray(value.audit) && value.audit.length <= 5 && value.audit.every(isAuditEntry);
}

export function readDashboardData(data: unknown): DashboardData {
  if (!isRecord(data)) return { platform: { status: 'failed' }, wiki: { status: 'failed' } };
  return {
    platform: isPlatform(data.platform) ? { status: 'ready', value: data.platform }
      : { status: data.platform === null ? 'denied' : 'failed' },
    wiki: readCounts(data.wiki, wikiKeys) ? { status: 'ready', value: data.wiki }
      : { status: data.wiki === null ? 'denied' : 'failed' },
  };
}
