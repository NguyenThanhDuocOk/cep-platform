'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { PermissionDeniedError, updateCurrentProfile } from '@/features/auth/access';
import { isLocale, localPath, type Locale } from '@/i18n/config';

export type ProfileResult = 'nameInvalid' | 'languageInvalid' | 'saveFailed' | 'signInRequired' | 'nameSaved' | 'languageSaved';

export async function saveProfile(locale: Locale, field: 'name' | 'language', _previous: ProfileResult | null,
  form: FormData): Promise<ProfileResult> {
  if (!isLocale(locale) || (field !== 'name' && field !== 'language')) return 'saveFailed';
  const raw = form.get(field);
  let destination = locale;
  try {
    if (field === 'name') {
      if (typeof raw !== 'string') return 'nameInvalid';
      const name = raw.trim();
      if ([...name].length > 100 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(name)) return 'nameInvalid';
      await updateCurrentProfile({ display_name: name || null });
    } else {
      if (typeof raw !== 'string' || !isLocale(raw)) return 'languageInvalid';
      await updateCurrentProfile({ locale: raw });
      destination = raw;
    }
  } catch (error) {
    return error instanceof PermissionDeniedError ? 'signInRequired' : 'saveFailed';
  }
  revalidatePath('/[locale]/account', 'page');
  revalidatePath('/[locale]/account/profile', 'page');
  if (destination !== locale) {
    redirect(`${localPath(destination, '/account/profile')}?language=saved`);
  }
  return field === 'name' ? 'nameSaved' : 'languageSaved';
}
