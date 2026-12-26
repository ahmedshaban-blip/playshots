import type { Lang } from '../domain/model/types.ts';
import { AR } from './ar.ts';
import { EN } from './en.ts';

export const STRINGS: Record<Lang, Record<string, string>> = { ar: AR, en: EN };
