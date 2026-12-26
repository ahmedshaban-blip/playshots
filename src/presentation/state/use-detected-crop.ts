import { useEffect, useState } from 'react';
import { analyzeCapture } from '../../render/canvas/capture-profile.ts';

const cache = new Map<string, number>();

/**
 * The status-bar height the detector reads from a capture, for showing as the
 * crop field's placeholder. Cached by source so a list of shots measures each
 * image once.
 */
export function useDetectedCrop(src: string): number | null {
  const [px, setPx] = useState<number | null>(cache.get(src) ?? null);
  useEffect(() => {
    if (cache.has(src)) {
      setPx(cache.get(src) ?? null);
      return;
    }
    let live = true;
    const img = new Image();
    img.onload = () => {
      const bar = analyzeCapture(img, [0.35, 0.65]).barPx;
      cache.set(src, bar);
      if (live) setPx(bar);
    };
    img.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  return px;
}
