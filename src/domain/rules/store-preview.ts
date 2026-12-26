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

/** The biggest the size slider goes, so a fix never names an unreachable scale. */
export const MAX_HEADLINE_SCALE = 1.3;

export interface FloorFix {
  /** the headline scale that clears the floor at this face and weight */
  scale: number;
  /** that scale as a whole percent, rounded up, for the copy */
  pct: number;
  /** false when the slider cannot reach it: a different face or weight is needed */
  reachable: boolean;
}

/**
 * What to do about a headline that reads under the floor: the exact scale, from
 * the same ink measurement the number comes from, so the advice and the number
 * can never disagree.
 */
export function floorFix(size: PlaySize, theme: StudioTheme, inkPx?: number): FloorFix | null {
  const { pt } = storeReadability(size, theme, inkPx);
  if (pt >= STORE_MIN_PT || pt <= 0) return null;
  const scale = theme.headlineScale * (STORE_MIN_PT / pt);
  const pct = Math.ceil(scale * 100);
  return { scale: pct / 100, pct, reachable: scale <= MAX_HEADLINE_SCALE + 1e-9 };
}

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
  /** what to do about it: the scale that clears the floor, when one can */
  fix?: FloorFix | null;
}

/** The banner is composed from the active shot, so it needs one to exist. */
export function featureAvailable(shots: Shot[]): boolean {
  return shots.length > 0;
}

export function storeIssues(shots: Shot[], theme: StudioTheme, inkPx?: number): PreviewIssue[] {
  const issues: PreviewIssue[] = [];
  if (shots.length) {
    const { pt } = storeReadability(SIZES[0], theme, inkPx);
    if (pt < STORE_MIN_PT) {
      issues.push({ kind: 'headline', shotIds: shots.map((s) => s.id), pt, fix: floorFix(SIZES[0], theme, inkPx) });
    }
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
