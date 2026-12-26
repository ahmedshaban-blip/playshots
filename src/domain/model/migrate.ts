import type { StudioTheme } from './types.ts';

type LegacyTheme = StudioTheme & { safeAreaBand?: boolean; showStatusBar?: boolean };

/**
 * Stored projects predate the single chrome control. Map their two old toggles
 * onto it so nothing silently falls back: band on meant "always reserve", and
 * an explicitly off status bar meant "no chrome".
 */
export function migrateTheme(theme: LegacyTheme): StudioTheme {
  const { safeAreaBand, showStatusBar, ...rest } = theme;
  if (rest.chrome) return rest;
  const chrome = safeAreaBand === true ? 'on' : showStatusBar === false ? 'off' : 'auto';
  return { ...rest, chrome };
}
