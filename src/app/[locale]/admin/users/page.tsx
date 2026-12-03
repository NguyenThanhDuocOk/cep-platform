import { notFound } from 'next/navigation';
import { AdminScreen } from '@/features/admin/admin-screen';
import { isLocale } from '@/i18n/config';
import type { QueryParams } from '@/features/admin/account-data';

export default async function UsersPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<QueryParams>}){
  const [{locale},query]=await Promise.all([params,searchParams]);
  if(!isLocale(locale)) notFound();
  return <AdminScreen locale={locale} page="users" query={query}/>;
}
