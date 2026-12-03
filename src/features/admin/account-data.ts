import 'server-only';
import { readUserContext } from '@/features/auth/session';

export const accountRoles = ['student','wiki_editor','wiki_publisher','learning_editor','learning_publisher','cms_editor','cms_publisher','mentor','tracker_staff','super_admin'] as const;
export const placeholderMailbox = /(?:[@.]example\.(?:com|net|org)$|[@.]localhost$|\.(?:invalid|test|example)$)/i;
export const accountCodePattern = /^CEP-USR-\d{6,19}$/;
export type Account = {
  id: string; code: string; email: string; display_name: string | null; locale: string | null;
  created_at: string | null; verified: boolean; locked: boolean; auth_banned: boolean;
  roles: string[];
};
export type Audit = { actor_code: string | null; action: string; fields: string[]; reason: string; outcome: string; created_at: string };
export type AccountDetail = Account & { history: Audit[]; last_sign_in_at: string | null };
export type Query = { search: string; role_filter: string; verification: string; status_filter: string; sort_order: string; page_number: number };
export type QueryParams = Record<string,string | string[] | undefined>;
export function accountQuery(params: QueryParams): Query {
  const value = (key: string) => { const entry = params[key]; return typeof entry === 'string' ? entry : ''; };
  const choose = (key: string, choices: readonly string[], fallback = '') => choices.includes(value(key)) ? value(key) : fallback;
  const page = Number(value('page'));
  return { search: value('q').trim().slice(0,254), role_filter: choose('role',accountRoles),
    verification: choose('verification',['verified','unverified']), status_filter: choose('status',['active','locked']),
    sort_order: choose('sort',['newest','oldest','name','code'],'newest'),
    page_number: Number.isSafeInteger(page) && page >= 1 ? Math.min(page,100000) : 1 };
}
export type ReadResult<T> = { state: 'ready'; data: T } | { state: 'denied' | 'unavailable' | 'failed' };
export async function readAdmin<T>(rpc: string, args: Record<string, unknown>, valid: (data: unknown) => boolean): Promise<ReadResult<T>> {
  const context = await readUserContext();
  if (!context) return { state: 'denied' };
  try {
    const { data,error } = await context.client.rpc(rpc,args,{ get: true });
    if (error) return { state: error.code === '42501' ? 'denied' : error.code === 'PGRST202' ? 'unavailable' : 'failed' };
    if (!valid(data)) return { state: 'failed' };
    return { state: 'ready', data: data as T };
  } catch { return { state: 'failed' }; }
}

export function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}

export function isAdminPage(data: unknown) {
  return isRecord(data) && Number.isSafeInteger(data.total) && Array.isArray(data.items);
}

export const listAccounts = (query: Query) => readAdmin<{ total: number; items: Account[] }>('admin_accounts', query, isAdminPage);
export const getAccount = (code: string) => readAdmin<AccountDetail | null>('admin_account', { target_code: code },
  data => data === null || (isRecord(data) && typeof data.code === 'string' && Array.isArray(data.history)));
