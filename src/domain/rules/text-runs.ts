import type { TextRun } from '../model/types.ts';

/**
 * The headline as styled spans.
 *
 * Until now a shot carried one caption plus one accent phrase, and the composer
 * coloured the accent words for the whole block. A run list is the same thing
 * written out: the plain text as 'ink', the accent phrase as 'accent'. Reading a
 * shot through this function means an old project and a new one go down the same
 * path, and nothing has to be rewritten on disk.
 */
export function runsFromCopy(caption: string, accent: string): TextRun[] {
  const text = caption;
  const needle = accent.trim();
  if (!needle) return text ? [{ text, tone: 'ink' }] : [];
  const at = text.toLowerCase().indexOf(needle.toLowerCase());
  if (at < 0) return text ? [{ text, tone: 'ink' }] : [];
  const out: TextRun[] = [];
  if (at > 0) out.push({ text: text.slice(0, at), tone: 'ink' });
  out.push({ text: text.slice(at, at + needle.length), tone: 'accent' });
  const rest = text.slice(at + needle.length);
  if (rest) out.push({ text: rest, tone: 'ink' });
  return out;
}

/** The shot's own runs when it has them, otherwise the ones its copy implies. */
export function runsOf(shot: { caption: string; accent: string; runs?: TextRun[] }): TextRun[] {
  return shot.runs && shot.runs.length ? shot.runs : runsFromCopy(shot.caption, shot.accent);
}

/** The plain text of a run list, which is what the copy field and the layout read. */
export function runsText(runs: TextRun[]): string {
  return runs.map((r) => r.text).join('');
}
