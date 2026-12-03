import { notFound } from 'next/navigation';
import { AdminScreen } from '@/features/admin/admin-screen';
import { accountCodePattern } from '@/features/admin/account-data';
import { isLocale } from '@/i18n/config';

export default async function AccountPage({params}:{params:Promise<{locale:string;code:string}>}){
  const {locale,code}=await params;
  if(!isLocale(locale)||!accountCodePattern.test(code)) notFound();
  return <AdminScreen locale={locale} page="users" accountCode={code}/>;
}
