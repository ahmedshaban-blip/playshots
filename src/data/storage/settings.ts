import { DEFAULT_SETTINGS } from '../../domain/model/defaults.ts';
import type { Settings } from '../../domain/model/types.ts';

const KEY = 'playshots.settings.v1';
const THEME_KEY = 'playshots.theme.v1';
const PROJECT_KEY = 'playshots.project.v1';

export function loadRememberedProject(): string {
  try {
    return localStorage.getItem(PROJECT_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveRememberedProject(id: string): void {
  try {
    localStorage.setItem(PROJECT_KEY, id);
  } catch {
    /* ignore */
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage full or blocked — the app keeps working for this session */
  }
}

export function loadTheme<T>(fallback: T): T {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export function saveTheme(theme: unknown): void {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(theme));
  } catch {
    /* ignore */
  }
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(THEME_KEY);
  } catch {
    /* ignore */
  }
}

export function hasKey(settings: Settings): boolean {
  if (settings.provider === 'gemini') return settings.geminiKey.trim().length > 8;
  if (settings.provider === 'openai') return settings.openaiKey.trim().length > 8;
  if (settings.provider === 'compatible') return settings.compatKey.trim().length > 8 && settings.compatBaseUrl.trim().length > 8;
  if (settings.provider === 'cloudflare') return settings.cfToken.trim().length > 8 && settings.cfAccountId.trim().length > 8;
  return false;
}
