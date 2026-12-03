import 'server-only';
import { headers } from 'next/headers';
import { readUserContext } from './session';
import { authConfig } from '@/lib/supabase/server';

export type Permission =
  | 'core.profile.read' | 'core.profile.update' | 'core.roles.manage' | 'admin.access'
  | 'wiki.read_staff' | 'wiki.edit' | 'wiki.publish'
  | 'learning.study' | 'learning.read_staff' | 'learning.edit' | 'learning.publish'
  | 'cms.read_staff' | 'cms.edit' | 'cms.publish'
  | 'mentor.book' | 'mentor.manage_assigned'
  | 'tracker.manage_own' | 'tracker.manage_assigned';

export type StaffRole = 'wiki_editor' | 'wiki_publisher' | 'learning_editor' | 'learning_publisher'
  | 'cms_editor' | 'cms_publisher' | 'mentor' | 'tracker_staff' | 'super_admin';

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  locale: 'vi' | 'en' | 'zh-cn';
  created_at: string;
  updated_at: string;
};

type ProfileUpdate = Partial<Pick<Profile, 'display_name' | 'avatar_url' | 'locale'>>;
const profileColumns = 'id,display_name,avatar_url,locale,created_at,updated_at';

export class PermissionDeniedError extends Error {
  constructor() {
    super('CEP permission denied');
    this.name = 'PermissionDeniedError';
  }
}

export async function getCurrentProfile(): Promise<Profile | null> {
  const context = await readUserContext();
  if (!context) return null;
  const { data, error } = await context.client.from('profiles').select(profileColumns)
    .eq('id', context.user.id).maybeSingle();
  if (error) throw new Error('CEP profile unavailable');
  return data;
}

export async function getCurrentPermissions(): Promise<readonly string[]> {
  const context = await readUserContext();
  return context?.permissions ?? [];
}

export async function hasPermission(permission: Permission): Promise<boolean> {
  return (await getCurrentPermissions()).includes(permission);
}

export async function requirePermission(permission: Permission): Promise<void> {
  if (!await hasPermission(permission)) throw new PermissionDeniedError();
}

// Invoke only in a Server Action or Route Handler; the database also enforces grants/RLS.
async function requireMutationContext() {
  const config = authConfig();
  if (!config || (await headers()).get('origin') !== config.origin) throw new PermissionDeniedError();
  const context = await readUserContext(true);
  if (!context) throw new PermissionDeniedError();
  return context;
}

export async function updateCurrentProfile(update: ProfileUpdate): Promise<Profile> {
  const { client, user } = await requireMutationContext();
  const fields: ProfileUpdate = {};
  if (update.display_name !== undefined) fields.display_name = update.display_name;
  if (update.avatar_url !== undefined) fields.avatar_url = update.avatar_url;
  if (update.locale !== undefined) fields.locale = update.locale;
  if (!Object.keys(fields).length) throw new Error('No profile changes');
  const { data, error } = await client.from('profiles').update(fields)
    .eq('id', user.id).select(profileColumns).single();
  if (error) throw new Error('CEP profile update rejected');
  return data;
}

export async function setUserRole(targetUser: string, role: StaffRole, grant: boolean, reason: string): Promise<boolean> {
  const { client, user, permissions } = await requireMutationContext();
  if (user.id === targetUser || !permissions.includes('admin.access') || !permissions.includes('core.roles.manage')) {
    throw new PermissionDeniedError();
  }
  const { data, error } = await client.rpc('set_user_role', {
    target_user: targetUser, target_role: role, grant_role: grant, reason, confirmed: true,
  });
  if (error?.code === '42501') throw new PermissionDeniedError();
  if (error) throw error;
  if (typeof data !== 'boolean') throw new Error('CEP role change result unavailable');
  return data;
}
