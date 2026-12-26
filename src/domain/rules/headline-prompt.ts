/**
 * Headline suggestions: the model sees the screenshot itself plus whatever the
 * user already typed, and answers with one short concrete line — not marketing
 * filler, which is the thing that makes store screenshots look generated.
 */
export function buildHeadlinePrompt(appName: string, existing: string, arabic: boolean): string {
  const language = arabic ? 'Arabic' : 'English';
  return [
    `You are writing the headline that sits above a phone screenshot on a Google Play listing for "${appName || 'this app'}".`,
    'Look at the screenshot and say what the user can actually do in it.',
    `Write ONE line in ${language}, at most 42 characters, no ending punctuation, no quotes.`,
    'Be concrete: name the action or the object visible on screen.',
    'Banned: seamless, powerful, easy to use, experience, effortless, revolutionary, discover, unlock, elevate, تجربة سلسة, قوية وسهلة, بكل سهولة, تجربة فريدة, اكتشف, استمتع.',
    existing.trim() ? `The current line is "${existing.trim()}" — improve on it, keep the same subject.` : '',
    'Answer with the line only.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Trims a model answer down to one clean headline. */
export function cleanHeadline(raw: string, max = 52): string {
  const first = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)[0] ?? '';
  const stripped = first
    .replace(/^[-*•\d.\s]+/, '')
    .replace(/^["'«»“”]+|["'«»“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.،,]$/g, '')
    .trim();
  return stripped.length > max ? `${stripped.slice(0, max - 1).trimEnd()}…` : stripped;
}

export function splitDataUrl(dataUrl: string): { mime: string; data: string } {
  const [meta, data] = dataUrl.split(',');
  const mime = meta.slice(5).split(';')[0] || 'image/png';
  return { mime, data: data ?? '' };
}
