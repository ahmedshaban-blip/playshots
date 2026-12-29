import type { Shot, StudioTheme, TextRun } from './types.ts';
import type { BlockId } from '../rules/text-runs.ts';

/**
 * The text on a shot, as a list.
 *
 * A shot's copy is three blocks - the headline, the app name and the tagline -
 * and until now each was read through its own field: the headline through
 * `caption` + `runs`, the name through `badge`, the tagline through the theme.
 * That is three shapes for one idea, and it is why the painter, the selection,
 * the frame and the field each grew their own copy of the same knowledge.
 *
 * This is the one list they can all read. It is derived, not stored: nothing on
 * disk changes, an existing project opens exactly as it did, and the fields stay
 * the source of truth until the painter loops over this list instead of them.
 */
export interface ShotBlock {
  id: BlockId;
  /** the block's own copy, as it is drawn */
  text: string;
  /** the headline's styled spans; the name and the tagline have none yet */
  runs?: TextRun[];
  /** a block with no copy is not drawn and cannot be selected */
  visible: boolean;
}

/** The blocks of a shot, in the order the canvas draws them. */
export function shotBlocks(shot: Shot, theme: StudioTheme): ShotBlock[] {
  // The app name and the tagline are the project's, not the shot's: they come from
  // the theme, which is where the lockup is painted from. `shot.badge` is a
  // different thing - the chip that sits on the headline - and it is drawn with the
  // headline, not as a block of its own.
  const gone = shot.deletedBlocks ?? [];
  const headline = shot.caption ?? '';
  const name = theme.appName ?? '';
  const tagline = theme.tagline ?? '';
  const free: ShotBlock[] = (shot.texts ?? []).map((t) => ({
    id: `free:${t.id}` as BlockId,
    text: t.text,
    visible: t.text.trim().length > 0,
  }));
  return [
    ...free,
    { id: 'headline', text: headline, runs: shot.runs, visible: headline.trim().length > 0 && !gone.includes('headline') },
    { id: 'appName', text: name, visible: name.trim().length > 0 && !gone.includes('appName') },
    { id: 'tagline', text: tagline, visible: tagline.trim().length > 0 && !gone.includes('tagline') },
  ];
}

/** One block by id, or null when the shot does not draw it. */
export function blockById(shot: Shot, theme: StudioTheme, id: BlockId): ShotBlock | null {
  return shotBlocks(shot, theme).find((b) => b.id === id && b.visible) ?? null;
}
