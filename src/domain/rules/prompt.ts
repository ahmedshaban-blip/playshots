import type { Settings, StudioTheme } from '../model/types.ts';

const PROPS = {
  local: '',
  ai: 'several glossy 3D clay props floating near the edges: rounded cubes, spheres, rings, soft glass shapes',
  none: 'no props, clean gradient only',
};

/**
 * The background prompt never asks for a phone or any text: those are drawn in
 * code on top, so the screenshot and the headline stay sharp and editable.
 */
export function buildBackgroundPrompt(theme: StudioTheme, settings: Settings, opts: { landscape?: boolean } = {}): string {
  const ratio = opts.landscape ? 'a wide landscape banner' : 'a tall portrait 9:16 canvas';
  const empty = settings.emptyBg
    ? 'The composition must stay empty in the middle third: no phone, no device, no screenshot, no text, no letters, no words, no logo, no watermark.'
    : 'No text, no letters, no logo, no watermark.';
  const props = PROPS[theme.props] || PROPS.local;
  const extra = settings.promptExtra.trim();
  return [
    `A premium app store marketing background, ${ratio}.`,
    `Soft gradient from ${theme.bg1} to ${theme.bg2}, smooth studio lighting, gentle vignette, subtle grain.`,
    props ? `${props}, placed around the edges of the frame.` : '',
    `Accent colour ${theme.accent} used sparingly on the props.`,
    empty,
    'Photorealistic 3D render, high detail, clean, modern, generous negative space.',
    extra,
  ]
    .filter(Boolean)
    .join(' ');
}

export function promptFingerprint(theme: StudioTheme, settings: Settings, landscape = false): string {
  return [
    theme.bg1,
    theme.bg2,
    theme.accent,
    theme.props,
    settings.promptExtra.trim(),
    settings.emptyBg ? 'empty' : 'full',
    landscape ? 'land' : 'port',
    settings.provider,
    settings.provider === 'gemini' ? settings.geminiModel : settings.openaiModel,
  ].join('|');
}
