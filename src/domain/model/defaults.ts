import type { Settings, StudioTheme } from '../model/types.ts';

export interface Preset {
  id: string;
  bg1: string;
  bg2: string;
  accent: string;
  textColor: string;
  labelAr: string;
  labelEn: string;
}

export const PRESETS: Preset[] = [
  { id: 'quvlox', bg1: '#07171d', bg2: '#0f4c5c', accent: '#1ed1a3', textColor: '#f1f5f9', labelAr: 'Quvlox', labelEn: 'Quvlox' },
  { id: 'violet', bg1: '#170b33', bg2: '#4c1d95', accent: '#ffd166', textColor: '#ffffff', labelAr: 'بنفسجي', labelEn: 'Violet' },
  { id: 'sunset', bg1: '#2a0f0a', bg2: '#9a3412', accent: '#fde68a', textColor: '#fff7ed', labelAr: 'غروب', labelEn: 'Sunset' },
  { id: 'ocean', bg1: '#04121f', bg2: '#075985', accent: '#67e8f9', textColor: '#f0f9ff', labelAr: 'محيط', labelEn: 'Ocean' },
  { id: 'mint', bg1: '#05201a', bg2: '#065f46', accent: '#a7f3d0', textColor: '#ecfdf5', labelAr: 'نعناع', labelEn: 'Mint' },
  { id: 'graphite', bg1: '#0b0f14', bg2: '#26323d', accent: '#f07156', textColor: '#f8fafc', labelAr: 'جرافيت', labelEn: 'Graphite' },
  { id: 'rose', bg1: '#2b0716', bg2: '#831843', accent: '#fbcfe8', textColor: '#fff1f2', labelAr: 'وردي', labelEn: 'Rose' },
  { id: 'showcase', bg1: '#f7fffc', bg2: '#d9f5ec', accent: '#0f9c85', textColor: '#0f172a', labelAr: 'استعراض', labelEn: 'Showcase' },
  { id: 'sand', bg1: '#1c1410', bg2: '#7c5c34', accent: '#ffd8a8', textColor: '#fffbeb', labelAr: 'رملي', labelEn: 'Sand' },
];

export const DEFAULT_THEME: StudioTheme = {
  bg1: PRESETS[0].bg1,
  bg2: PRESETS[0].bg2,
  accent: PRESETS[0].accent,
  textColor: PRESETS[0].textColor,
  font: 'Cairo',
  latinFont: 'Plus Jakarta Sans',
  arabicFont: 'Cairo',
  headlineScale: 1,
  headlineWeight: 0,
  headlineColor: '',
  screenInset: 0,
  props: 'local',
  showBadge: true,
  chrome: 'auto',
  showShadow: true,
  preset: 'quvlox',
  paletteSource: 'icon',
  appName: '',
  tagline: '',
};

export const DEFAULT_SETTINGS: Settings = {
  provider: 'none',
  geminiKey: '',
  geminiModel: 'gemini-nano-banana-2.1',
  geminiSize: '2K',
  openaiKey: '',
  openaiModel: 'gpt-image-1',
  compatBaseUrl: '',
  compatModel: '',
  compatKey: '',
  compatSize: '',
  cfAccountId: '',
  cfToken: '',
  cfModel: '@cf/black-forest-labs/flux-1-schnell',
  proxyUrl: '',
  emptyBg: true,
  promptExtra: '',
  appName: '',
  tagline: '',
  icon: '',
  textModel: 'gemini-2.5-flash',
  copyLang: '',
};

/** The demo capture is a news app, so the demo's lockup is that app, not a placeholder. */
export const SAMPLE_BRAND = { appName: 'أخبار اليوم', tagline: 'أهم الأخبار في مكان واحد' };

export const SAMPLE_CAPTIONS_AR = [
  { caption: 'كل أخبارك في مكان واحد', accent: 'مكان واحد', badge: 'أسرع من التطبيقات' },
  { caption: 'اقرأ بدون تشتيت', accent: 'بدون تشتيت', badge: 'وضع القراءة' },
  { caption: 'احفظ وارجع لاحقاً', accent: 'لاحقاً', badge: 'أوفلاين' },
];
