'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown, PanelLeft, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { AuthForm } from '@/features/auth/auth-form';
import { localPath, type Locale } from '@/i18n/config';
import { MemberAvatar } from './member-avatar';

export function MobilePortalNav({ children }: { children: ReactNode }) {
  const t = useTranslations('portal');
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  return <details className="portal-mobile-nav" ref={disclosure} onKeyDown={(event) => {
    if (event.key !== 'Escape' || !disclosure.current?.open) return;
    disclosure.current.open = false;
    trigger.current?.focus();
  }}>
    <summary className="button button-outline" ref={trigger}>
      <PanelLeft size={17} aria-hidden="true" />{t('navigation')}<ChevronDown size={15} aria-hidden="true" />
    </summary>
    <div onClick={(event) => {
      if (event.target instanceof Element && event.target.closest('a') && disclosure.current) {
        disclosure.current.open = false;
      }
    }}>{children}</div>
  </details>;
}

export function AccountDropdown({ locale, name, email }: { locale: Locale; name: string | null; email: string }) {
  const t = useTranslations('portal');
  const [open, setOpen] = useState(false);
  const panel = useId();
  const trigger = useRef<HTMLButtonElement>(null);

  return <div className="portal-account" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={(event) => {
    if (event.key !== 'Escape' || !open) return;
    setOpen(false);
    trigger.current?.focus();
  }}>
    <Button ref={trigger} variant="outline" className="portal-account-trigger" aria-label={t('accountMenu')}
      aria-expanded={open} aria-controls={panel} onClick={() => setOpen(value => !value)}>
      <MemberAvatar name={name} email={email} /><span className="portal-account-name">{name ?? t('account')}</span><ChevronDown size={15} aria-hidden="true" />
    </Button>
    <div className="portal-account-panel" id={panel} hidden={!open}>
      <p className="portal-account-email">{email}</p>
      <Link className="portal-nav-link" href={localPath(locale, '/account/profile')} prefetch={false} onClick={() => setOpen(false)}>
        <UserRound size={17} aria-hidden="true" />{t('accountSettings')}
      </Link>
      <AuthForm locale={locale} operation="logout" buttonVariant="outline" />
    </div>
  </div>;
}
