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

/**
 * Every text element on the canvas is the same thing: a list of styled runs.
 *
 * The headline belongs to the shot; the app name and the tagline belong to the
 * project's theme, because they are the same lockup on every shot. Both are read
 * through this one shape, so the editor, the dock and the composer do not care
 * which element they are working on. The plain string fields stay the source for
 * anything that has no runs, which is why a project written before runs existed
 * opens exactly as it did.
 */
export type TextBlockId = 'headline' | 'appName' | 'tagline';

/** A text block on a shot: one of the three the layout gives, or a text the user added. */
export type BlockId = TextBlockId | `free:${string}`;

export interface TextBlock {
  id: TextBlockId;
  runs: TextRun[];
}

export function headlineBlock(shot: { caption: string; accent: string; runs?: TextRun[] }): TextBlock {
  return { id: 'headline', runs: runsOf(shot) };
}

export function brandBlocks(theme: {
  appName: string;
  tagline: string;
  appNameRuns?: TextRun[];
  taglineRuns?: TextRun[];
}): TextBlock[] {
  return [
    { id: 'appName', runs: theme.appNameRuns?.length ? theme.appNameRuns : plain(theme.appName) },
    { id: 'tagline', runs: theme.taglineRuns?.length ? theme.taglineRuns : plain(theme.tagline) },
  ];
}

function plain(text: string): TextRun[] {
  return text ? [{ text, tone: 'ink' }] : [];
}

/** The plain text a block stands for: what the settings fields and the layout read. */
export function blockText(block: TextBlock): string {
  return runsText(block.runs);
}
