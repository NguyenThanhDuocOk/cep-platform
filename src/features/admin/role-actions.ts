'use server';

import { revalidatePath } from 'next/cache';
import { PermissionDeniedError, setUserRole } from '@/features/auth/access';
import { isLocale, localPath, type Locale } from '@/i18n/config';
import { accountCodePattern, accountRoles, isRecord } from './account-data';

export type RoleActionResult = 'success' | 'unchanged' | 'denied' | 'invalid' | 'unavailable' | 'failed';

export async function roleAction(locale: Locale, target: { id: string; code: string }, grant: boolean,
  _previous: RoleActionResult | null, form: FormData): Promise<RoleActionResult> {
  if (!isLocale(locale) || typeof target?.id !== 'string' || !accountCodePattern.test(target.code) || typeof grant !== 'boolean') return 'invalid';
  const selected = form.get('role');
  const role = accountRoles.find(item => item === selected);
  const value = form.get('reason');
  const reason = typeof value === 'string' ? value.trim() : '';
  if (form.get('confirm') !== 'yes' || !role || role === 'student'
      || reason.length < 3 || reason.length > 500 || /[\p{Cc}]/u.test(reason)) return 'invalid';
  try {
    if (!await setUserRole(target.id, role, grant, reason)) return 'unchanged';
    for (const path of ['/admin/users', `/admin/users/${target.code}`, '/admin/roles', '/admin/audit-logs']) {
      revalidatePath(localPath(locale, path));
    }
    return 'success';
  } catch (error) {
    if (error instanceof PermissionDeniedError) return 'denied';
    if (isRecord(error) && error.code === 'PGRST202') return 'unavailable';
    if (isRecord(error) && error.code === '22023') return 'invalid';
    return 'failed';
  }
}
