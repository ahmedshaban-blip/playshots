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
  /** Gap between the screenshot and the bezel, as a fraction of the screen width. */
  screenInset: number;
  props: PropsMode;
  showBadge: boolean;
  /** undefined = auto: on for a cutout frame whose screenshot has no bar. */
  showStatusBar?: boolean;
  /** Cutout safe-area band: content starts below the island, nothing under it. */
  safeAreaBand: boolean;
  showShadow: boolean;
  preset: string;
  paletteSource: PaletteSource;
  appName: string;
  tagline: string;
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
  /** Language the generated copy must be written in, and the layout direction it implies. */
  copyLang: Lang;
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
}
