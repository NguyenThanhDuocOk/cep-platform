import 'server-only';
import { accountRoles, isAdminPage, isRecord, readAdmin, type QueryParams } from './account-data';

export const auditSources = ['rbac', 'account'] as const;
export const auditEvents = ['grant', 'revoke', 'INSERT', 'UPDATE', 'DELETE', 'profile_update', 'lock', 'unlock', 'create', 'recovery'] as const;
export const auditOutcomes = ['pending', 'success', 'failed'] as const;

export type Role = { code: string; permissions: string[]; total: number };
type Catalog = { roles: Role[]; users: { code: string; display_name: string | null }[] };
export type AuditEvent = {
  id: number; source: string; entity: string; event: string; role_code: string | null; permission_code: string | null;
  actor_code: string | null; target_code: string | null; fields: string[]; reason: string | null; outcome: string; created_at: string;
};

function select(params: QueryParams, key: string, options: readonly string[], fallback = '') {
  const value = params[key];
  return typeof value === 'string' && options.includes(value) ? value : fallback;
}

export function adminPageNumber(params: QueryParams) {
  const page = typeof params.page === 'string' ? Number(params.page) : 1;
  return Number.isSafeInteger(page) && page > 0 ? Math.min(100000, page) : 1;
}

export function selectedRole(params: QueryParams) {
  return select(params, 'role', accountRoles, 'student');
}

export function auditQuery(params: QueryParams) {
  return {
    search: typeof params.q === 'string' ? params.q.trim().slice(0, 254) : '',
    source_filter: select(params, 'source', auditSources), event_filter: select(params, 'event', auditEvents),
    role_filter: select(params, 'role', accountRoles), outcome_filter: select(params, 'outcome', auditOutcomes),
    page_number: adminPageNumber(params),
  };
}

export const getRoleCatalog = (role: string, page: number) => readAdmin<Catalog>('admin_role_catalog',
  { selected_role: role, page_number: page }, data => isRecord(data) && Array.isArray(data.roles) && Array.isArray(data.users));

export const getAuditHistory = (query: ReturnType<typeof auditQuery>) =>
  readAdmin<{ total: number; items: AuditEvent[] }>('admin_audit_history', query, isAdminPage);
