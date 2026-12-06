'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Track } from './model';

const chinese = {
  hsk: '星期六上午九点，我们在图书馆门口见。',
  hskk: '我喜欢在图书馆学习，因为那里很安静。我通常下午去。',
};

export function Sample({ track }: { track: Track }) {
  const t = useTranslations('study');
  const s = useTranslations(`study.samples.${track}`);
  const [failed, setFailed] = useState(false);
  function listen() {
    if (!(track in chinese) || !('speechSynthesis' in window)) return setFailed(true);
    const engine = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(chinese[track as keyof typeof chinese]);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.85;
    utterance.onerror = event => setFailed(!['canceled','interrupted'].includes(event.error));
    setFailed(false);
    engine.cancel();
    engine.speak(utterance);
  }
  return <article className="lesson-card">
    <h1>{s('title')}</h1><p>{s('goal')}</p>
    <h2>{t('exercise')}</h2><p>{s('prompt')}</p>
    {(track === 'hsk' || track === 'hskk') && <>
      <button type="button" className="button button-outline" onClick={listen}>{t('listen')}</button>
      {failed && <p role="status">{t('voiceUnavailable')}</p>}
    </>}
    <details><summary>{t('solution')}</summary><p>{s('answer')}</p></details>
  </article>;
}
