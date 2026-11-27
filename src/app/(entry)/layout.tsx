import type { Metadata } from 'next';

export const metadata: Metadata = { robots: { index: false, follow: false }, icons: { icon: '/branding/cep-icon.png' } };

export default function EntryLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
