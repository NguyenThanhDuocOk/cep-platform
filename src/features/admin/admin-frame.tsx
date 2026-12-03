'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Menu, PanelLeftClose, PanelLeftOpen, ShieldCheck, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LocaleSwitcher, ThemeToggle } from '@/components/layout/header';
import { AccountDropdown } from '@/features/portal/portal-controls';
import { localPath, type Locale } from '@/i18n/config';

export function AdminFrame({ locale, name, email, navigation, children }: {
  locale: Locale; name: string | null; email: string; navigation: ReactNode; children: ReactNode;
}) {
  const t = useTranslations('admin');
  const skip = useTranslations()('skip');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const sidebar = useId();

  return <div className="admin-frame" data-collapsed={collapsed} data-mobile-open={mobileOpen}>
    <header className="admin-header">
      <a className="skip-link" href="#main-content">{skip}</a>
      <button type="button" className="icon-button admin-wide-toggle" aria-controls={sidebar} aria-expanded={!collapsed}
        aria-label={t(collapsed ? 'expandSidebar' : 'collapseSidebar')} title={t(collapsed ? 'expandSidebar' : 'collapseSidebar')}
        onClick={() => setCollapsed(value => !value)}>
        {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
      </button>
      <button type="button" className="icon-button admin-mobile-toggle" aria-controls={sidebar} aria-expanded={mobileOpen}
        aria-label={t(mobileOpen ? 'closeNavigation' : 'openNavigation')} ref={mobileToggle}
        onKeyDown={event => { if (event.key === 'Escape') setMobileOpen(false); }}
        onClick={() => setMobileOpen(value => !value)}>
        {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>
      <Link className="admin-brand" href={localPath(locale, '/admin')} prefetch={false} aria-label={t('title')}>
        <ShieldCheck size={20} aria-hidden="true" /><span>{t('title')}</span>
      </Link>
      <div className="admin-header-tools">
        <LocaleSwitcher />
        <ThemeToggle />
        <AccountDropdown locale={locale} name={name} email={email} />
      </div>
    </header>
    <aside id={sidebar} className="admin-sidebar" onKeyDown={event => {
      if (event.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
        mobileToggle.current?.focus();
      }
    }} onClick={event => {
      if (mobileOpen && event.target instanceof Element && event.target.closest('a')) setMobileOpen(false);
    }}>{navigation}</aside>
    <main id="main-content" className="admin-content" tabIndex={-1}>{children}</main>
  </div>;
}
