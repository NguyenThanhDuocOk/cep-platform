'use client';
import { useActionState, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { accountAction, type AccountAction, type ActionResult } from './account-actions';
import { roleAction, type RoleActionResult } from './role-actions';
import type { Account } from './account-data';
import type { Locale } from '@/i18n/config';

function useConfirmation(message: string) {
  const confirmation = useRef<HTMLInputElement>(null);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (!confirmation.current || !window.confirm(message)) {
      event.preventDefault();
      return;
    }
    confirmation.current.value = 'yes';
  }
  return { confirmation, onSubmit };
}

export function AccountForm({ locale, action, account }: {
  locale: Locale; action: AccountAction; account?: Pick<Account, 'code' | 'display_name' | 'locale'>;
}) {
  const t = useTranslations('accountAdmin');
  const [state, submit, pending] = useActionState<ActionResult | null, FormData>(accountAction.bind(null, locale, action, account?.code ?? ''), null);
  const id = useId();
  const { confirmation, onSubmit } = useConfirmation(t('confirm'));
  return <form action={submit} className="admin-account-form" onSubmit={onSubmit}>
    {action==='create' && <><label>{t('email')}<input required type="email" name="email" maxLength={254}/></label><p className="muted">{t('createHelp')}</p></>}
    {action==='profile' && <>
      <label>{t('name')}<input name="name" maxLength={100} defaultValue={account?.display_name ?? ''}/></label>
      <label>{t('language')}<select name="locale" defaultValue={account?.locale ?? 'vi'}><option value="vi">Tiếng Việt</option><option value="en">English</option><option value="zh-cn">简体中文</option></select></label>
    </>}
    {action==='recovery' && <p className="muted">{t('recoveryHelp')}</p>}
    <label htmlFor={id}>{t('reason')}</label><textarea id={id} name="reason" required minLength={3} maxLength={500} rows={2}/>
    <input ref={confirmation} type="hidden" name="confirm" defaultValue=""/>
    <button className="button button-outline" disabled={pending}>{pending?t('working'):t(action)}</button>
    {state && !pending && <p role="status" className={state==='success'?'':'muted'}>{t('results.'+state)}</p>}
  </form>;
}

export function RoleChangeForm({ locale, target, grant, options }: {
  locale: Locale; target: Pick<Account, 'id' | 'code'>; grant: boolean; options: { code: string; label: string }[];
}) {
  const t = useTranslations('roleAdmin');
  const account = useTranslations('accountAdmin');
  const [state, submit, pending] = useActionState<RoleActionResult | null, FormData>(roleAction.bind(null, locale, target, grant), null);
  const { confirmation, onSubmit } = useConfirmation(t(grant ? 'confirmGrant' : 'confirmRevoke', { code: target.code }));
  return <form action={submit} className="admin-account-form" onSubmit={onSubmit}>
    <label>{t(grant ? 'roleToGrant' : 'roleToRevoke')}
      <select name="role" required defaultValue="">
        <option value="" disabled>{t('chooseRole')}</option>
        {options.map(role => <option key={role.code} value={role.code}>{role.label}</option>)}
      </select>
    </label>
    <label>{account('reason')}<textarea name="reason" required minLength={3} maxLength={500} rows={2}/></label>
    <input ref={confirmation} type="hidden" name="confirm" defaultValue=""/>
    <button className="button button-outline" disabled={pending}>{pending ? account('working') : t(grant ? 'grant' : 'revoke')}</button>
    {state && !pending && <p role="status">{state === 'unchanged' ? t('unchanged') : account(`results.${state}`)}</p>}
  </form>;
}
export function CopyAccountId({id}:{id:string}) {
  const t=useTranslations('accountAdmin');
  const [copied,setCopied]=useState(false);
  return <button type="button" className="button button-outline" onClick={async()=>{try{await navigator.clipboard.writeText(id);setCopied(true);}catch{setCopied(false);}}}>{t(copied?'copied':'copy')}</button>;
}
