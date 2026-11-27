import { redirect } from 'next/navigation';
import { defaultLocale, localPath } from '@/i18n/config';

export default function Index() {
  redirect(localPath(defaultLocale));
}
