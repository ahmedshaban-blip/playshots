import { useSyncExternalStore } from 'react';
import type { Lang } from '../domain/model/types.ts';
import { STRINGS } from './strings.ts';

let lang: Lang = (localStorage.getItem('playshots.lang') as Lang) || 'ar';
const listeners = new Set<() => void>();

function apply(): void {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}
apply();

export function setLang(next: Lang): void {
  lang = next;
  localStorage.setItem('playshots.lang', next);
  apply();
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useI18n(): { lang: Lang; t: (key: string) => string; toggle: () => void } {
  const current = useSyncExternalStore(subscribe, () => lang, () => lang);
  const t = (key: string): string => STRINGS[current][key] ?? key;
  return { lang: current, t, toggle: () => setLang(current === 'ar' ? 'en' : 'ar') };
}
