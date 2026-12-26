import type { PlaySize, SizeKey } from '../model/types.ts';

export const SIZES: PlaySize[] = [
  { key: 'phone', label: 'Phone', w: 1080, h: 1920 },
  { key: 'tab7', label: 'Tablet 7"', w: 1200, h: 1920 },
  { key: 'tab10', label: 'Tablet 10"', w: 1600, h: 2560 },
  { key: 'feature', label: 'Feature', w: 1024, h: 500, landscape: true },
];

export function sizeByKey(key: SizeKey): PlaySize {
  return SIZES.find((s) => s.key === key) ?? SIZES[0];
}

/** Play limits: 2–8 shots, each side 320–3840 px, max side ≤ 2.3× min side. */
export const PLAY_RULES = {
  minShots: 2,
  maxShots: 8,
  minSide: 320,
  maxSide: 3840,
  maxRatio: 2.3,
  feature: { w: 1024, h: 500 },
  minRecommend: 1080,
};

export function checkSize(w: number, h: number): string[] {
  const problems: string[] = [];
  const min = Math.min(w, h);
  const max = Math.max(w, h);
  if (min < PLAY_RULES.minSide) problems.push('short side under 320px');
  if (max > PLAY_RULES.maxSide) problems.push('long side over 3840px');
  if (max / min > PLAY_RULES.maxRatio) problems.push('ratio over 2.3:1');
  return problems;
}
