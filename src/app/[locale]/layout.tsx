import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { isLocale, locales } from '@/i18n/config';
import { PublicLayout } from '@/components/layout/public-layout';
import { SiteProviders } from '@/components/layout/site-providers';
import { listUniversities } from '@/features/universities/repository';
import '../globals.css';

type Props = Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale });
  return {
    title: { default: 'China Entrance Pro', template: '%s | China Entrance Pro' },
    description: t('heroIntro'),
    robots: { index: false, follow: false },
    icons: { icon: '/branding/cep-icon.png' },
    openGraph: { siteName: 'China Entrance Pro', type: 'website', description: t('heroIntro') },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale === 'zh-cn' ? 'zh-CN' : locale} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider locale={locale} timeZone="Asia/Ho_Chi_Minh">
          <SiteProviders schools={listUniversities()}>
            <PublicLayout>{children}</PublicLayout>
          </SiteProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
