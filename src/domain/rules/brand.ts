import type { Settings, StudioTheme } from '../model/types.ts';

/**
 * The app name and tagline live in the settings fields the UI edits; the theme
 * carries the last drawn value. Settings win when they are filled in.
 */
export function brandTheme(theme: StudioTheme, settings: Settings): StudioTheme {
  const appName = settings.appName.trim() || theme.appName;
  const tagline = settings.tagline.trim() || theme.tagline;
  if (appName === theme.appName && tagline === theme.tagline) return theme;
  return { ...theme, appName, tagline };
}
