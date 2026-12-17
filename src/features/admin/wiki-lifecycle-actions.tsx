'use client';

import { EyeOff, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { localPath, type Locale } from '@/i18n/config';
import { manageWikiUniversity, type WikiResult } from './wiki-actions';

const icons = { edit: Pencil, hide: EyeOff, trash: Trash2, restore: RotateCcw };
type Action = keyof typeof icons;

export function WikiLifecycleActions({ locale, slug, id, updated, actions, compact = false }: {
  locale: Locale; slug: string; id: string; updated: string; actions: Action[]; compact?: boolean;
}) {
  const router = useRouter();
  const t = useTranslations('wikiManage');
  const feedback = useTranslations('wikiCms.result');
  const [pending, start] = useTransition();
  const [result, setResult] = useState<WikiResult['status']>();
  return (
    <div className="wiki-lifecycle">
      <div className="admin-quick-actions">
        {actions.map(action => {
          const Icon = icons[action];
          return <button key={action} type="button" className="button button-outline wiki-icon-action"
            title={t(action)} aria-label={t(action)} disabled={pending}
            onClick={() => {
              if (action !== 'edit' && !window.confirm(t(`confirm.${action}`))) return;
              start(async () => {
                try {
                  const response = await manageWikiUniversity(locale, slug, id, updated, action);
                  setResult(response.status);
                  if (response.status !== 'saved') return;
                  if (action === 'edit') router.push(localPath(locale, '/admin/wiki/' + slug));
                  router.refresh();
                } catch {
                  setResult('failed');
                }
              });
            }}>
            <Icon size={17} aria-hidden="true" />{!compact && t(action)}
          </button>;
        })}
      </div>
      {result && <small role={result === 'saved' ? 'status' : 'alert'}>{feedback(result)}</small>}
    </div>
  );
}
