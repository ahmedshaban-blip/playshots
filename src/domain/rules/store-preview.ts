import type { PlaySize, Shot, StudioTheme } from '../model/types.ts';
import { SIZES } from '../model/sizes.ts';
import { headlineSize } from './layout.ts';

/**
 * How wide one screenshot tile is in the Play listing row: 113pt of a 393pt
 * phone. That is the size the eye actually reads a headline at, so it is the
 * one the readability number is computed against - not the export's own pixels.
 */
export const STORE_TILE_PT = 113;

/** Below this the headline is unreadable in the row, so the preview flags it. */
export const STORE_MIN_PT = 10;

export interface Readability {
  /** headline height as a share of the image width */
  pct: number;
  /** what the eye sees in the store row, in points */
  pt: number;
}

/**
 * @param inkPx the drawn height of the headline's glyphs, from the canvas. When
 *   omitted the nominal size is used, which is what a test process without a
 *   canvas can do; every UI call passes the measured value so the number reacts
 *   to the font family and the weight.
 */
export function storeReadability(size: PlaySize, theme: StudioTheme, inkPx?: number): Readability {
  const height = inkPx && inkPx > 0 ? inkPx : headlineSize(size, theme);
  const pct = height / size.w;
  return { pct, pt: Math.round(pct * STORE_TILE_PT * 10) / 10 };
}

export type PreviewIssueKind = 'headline' | 'feature';

export interface PreviewIssue {
  kind: PreviewIssueKind;
  /** the shots the problem lands on: the preview jumps to the first one */
  shotIds: string[];
  /** the readability number, for the headline issue */
  pt: number;
}

/** The banner is composed from the active shot, so it needs one to exist. */
export function featureAvailable(shots: Shot[]): boolean {
  return shots.length > 0;
}

export function storeIssues(shots: Shot[], theme: StudioTheme, inkPx?: number): PreviewIssue[] {
  const issues: PreviewIssue[] = [];
  if (shots.length) {
    const { pt } = storeReadability(SIZES[0], theme, inkPx);
    if (pt < STORE_MIN_PT) issues.push({ kind: 'headline', shotIds: shots.map((s) => s.id), pt });
  }
  if (!featureAvailable(shots)) issues.push({ kind: 'feature', shotIds: [], pt: 0 });
  return issues;
}

/** The headline scale that lifts the phone headline to the 10pt floor. */
export function headlineScaleForFloor(theme: StudioTheme): number {
  const { pt } = storeReadability(SIZES[0], theme);
  if (pt <= 0) return theme.headlineScale;
  return Math.ceil(((theme.headlineScale * STORE_MIN_PT) / pt) * 100) / 100;
}

export interface SizeSlot {
  key: string;
  w: number;
  h: number;
  ok: boolean;
}

export function sizeSlots(shots: Shot[]): SizeSlot[] {
  return SIZES.map((s) => ({
    key: s.key,
    w: s.w,
    h: s.h,
    ok: s.landscape ? featureAvailable(shots) : shots.length > 0,
  }));
}
