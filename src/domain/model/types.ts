import type { BlockId, TextBlockId } from '../rules/text-runs.ts';

export type SizeKey = 'phone' | 'tab7' | 'tab10' | 'feature';
export type Provider = 'gemini' | 'openai' | 'compatible' | 'cloudflare' | 'none';
export type PropsMode = 'local' | 'ai' | 'none';
export type PaletteSource = 'icon' | 'preset' | 'manual';
export type BgStatus = 'idle' | 'busy' | 'done' | 'error';
export type Lang = 'ar' | 'en';

export interface PlaySize {
  key: SizeKey;
  label: string;
  w: number;
  h: number;
  landscape?: boolean;
}

/**
 * One styled span of the headline.
 *
 * A shot keeps its headline as a list of these. A shot with no runs is the old
 * shape (caption + accent) and is read through runsFromCopy(), so nothing has to
 * be migrated on disk for the existing projects to open.
 */
export interface TextRun {
  text: string;
  /** 'ink' and 'accent' follow the palette; any other value pins the colour */
  tone?: 'ink' | 'accent' | string;
  weight?: number;
  /** multiplier of the block's drawn size; unset is 1 */
  scale?: number;
}

/**
 * A text block the user added to a shot - what a duplicate becomes. It carries its
 * own copy and its own place on the page, in design px, so it belongs to the shot
 * rather than to the layout.
 */
export interface FreeText {
  id: string;
  text: string;
  x: number;
  y: number;
  /** the width it wraps to, taken from the block it was copied from */
  w?: number;
}

export interface Shot {
  id: string;
  src: string;
  caption: string;
  accent: string;
  badge: string;
  bg: string | null;
  bgStatus: BgStatus;
  bgError?: string;
  pills: string[];
  /** Icon per pill, in pill order; 'app' draws the app icon. */
  pillIcons?: string[];
  /** pixels to crop from the top of the capture; unset means none */
  cropTopPx?: number;
  /** share of the copy column the headline may use, 0.35-1; unset means all of it */
  columnWidth?: number;
  /**
   * Where the column's own start edge sits, in design px from the column the
   * layout gives it, so the side handle that moves the start edge can leave it
   * where the finger dropped it instead of snapping back to the layout's edge.
   */
  columnOffset?: number;
  /**
   * The share of the set type size the copy is held at while the side handle owns
   * the column: the copy re-wraps and the box grows in lines instead of the glyphs
   * shrinking. Unset means the layout fits the type to the column.
   */
  columnHold?: number;
  /** where the copy block sits, as an offset from the column the layout gives it */
  textX?: number;
  textY?: number;
  /** how tall the copy's box is, in design px; unset means all the room there is */
  textHeight?: number;
  /** how far the copy block is turned, in degrees about its own centre */
  textRotate?: number;
  /** the headline as styled spans; unset means it is still caption + accent */
  runs?: TextRun[];
  /** the blocks the user has locked on this shot: they keep their place and their copy */
  lockedBlocks?: BlockId[];
  /**
   * The blocks the user deleted from this shot. A deleted block is not drawn and
   * cannot be selected; undo puts it back. The copy itself is kept, so restoring
   * one is a single change and never a retype.
   */
  deletedBlocks?: TextBlockId[];
  /** text blocks the user added to this shot, drawn over the copy the layout places */
  texts?: FreeText[];
  offsetX: number;
  offsetY: number;
  phoneScale: number;
  tilt: number;
}

export interface StudioTheme {
  bg1: string;
  bg2: string;
  accent: string;
  textColor: string;
  /** Latin family for the app name; Arabic family for headline and tagline. */
  latinFont: string;
  arabicFont: string;
  font: string;
  headlineScale: number;
  /** the headline's own weight and colour; empty/0 means the drawn default */
  headlineWeight?: number;
  headlineColor?: string;
  /** the tagline under the app name: weight and colour, 0/empty = drawn default */
  taglineWeight?: number;
  taglineColor?: string;
  /** Gap between the screenshot and the bezel, as a fraction of the screen width. */
  screenInset: number;
  props: PropsMode;
  showBadge: boolean;
  /** Auto reserves only what the hardware needs; on/off are explicit choices. */
  chrome: 'auto' | 'on' | 'off';
  showShadow: boolean;
  preset: string;
  paletteSource: PaletteSource;
  appName: string;
  tagline: string;
  /** the same two texts as styled spans; unset means plain text from the fields */
  appNameRuns?: TextRun[];
  taglineRuns?: TextRun[];
}

export interface Settings {
  provider: Provider;
  geminiKey: string;
  geminiModel: string;
  geminiSize: string;
  openaiKey: string;
  openaiModel: string;
  compatBaseUrl: string;
  compatModel: string;
  compatKey: string;
  compatSize: string;
  cfAccountId: string;
  cfToken: string;
  cfModel: string;
  proxyUrl: string;
  emptyBg: boolean;
  promptExtra: string;
  appName: string;
  tagline: string;
  icon: string;
  textModel: string;
  /**
   * Language the generated copy must be written in, and the layout direction it
   * implies. Empty means unset: it follows the interface language until he picks.
   */
  copyLang: Lang | '';
}

/** Where the app lockup (icon, name, tagline) is drawn, and the column it owns. */
export interface BrandBand {
  left: number;
  top: number;
  side: number;
  width: number;
  rtl: boolean;
  /** multiplier on the lockup's own type and tile sizes; 1 is the portrait spec */
  scale: number;
}

/** The copy column: the headline and its badge live inside it. */
export interface CopyBand {
  left: number;
  top: number;
  width: number;
  /** the lowest row the copy may reach */
  bottom: number;
}

/** The stacked feature pills' column. */
export interface PillsBand {
  left: number;
  top: number;
  width: number;
}

export interface Geometry {
  w: number;
  h: number;
  padX: number;
  textTop: number;
  textWidth: number;
  badgeY: number;
  phone: { cx: number; cy: number; w: number; h: number };
  radius: number;
  headline: number;
  /** A landscape canvas puts the phone beside the copy; a portrait one stacks it under. */
  landscape: boolean;
  brand: BrandBand;
  /** null when the copy column has to be measured against the lockup first (portrait) */
  copy: CopyBand | null;
  /** null when the canvas is too short to carry the pills beside the copy */
  pills: PillsBand | null;
}
