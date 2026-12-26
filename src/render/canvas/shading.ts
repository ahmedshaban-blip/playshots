import type { Palette } from '../palette.ts';
import { mix } from './draw-waves.ts';

/**
 * One light rig for the whole scene, defined in code so every shape agrees on
 * where the light is. Five layers per shape: gradient base, blurred occlusion,
 * tinted bounce, blurred highlight, grain.
 */
export interface LightRig {
  /** key light direction, unit vector */
  kx: number;
  ky: number;
  base: string;
  shade: string;
  highlight: string;
  bounce: string;
  ambient: number;
}

export function lightRig(p: Palette): LightRig {
  const base = mix(p.primary, '#ffffff', 0.52);
  return {
    kx: -0.55,
    ky: -0.83,
    base,
    shade: mix(p.primary, '#0b1a20', 0.42),
    highlight: mix(p.primary, '#ffffff', 0.92),
    bounce: mix(p.primary, '#ffffff', 0.2),
    ambient: 0.28,
  };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Layer 1: the base gradient, running along the key direction. */
export function baseGradient(ctx: CanvasRenderingContext2D, box: Box, rig: LightRig): CanvasGradient {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const reach = Math.max(box.w, box.h) * 0.62;
  const g = ctx.createLinearGradient(cx + rig.kx * reach, cy + rig.ky * reach, cx - rig.kx * reach, cy - rig.ky * reach);
  g.addColorStop(0, rig.highlight);
  g.addColorStop(0.45, rig.base);
  g.addColorStop(1, rig.shade);
  return g;
}

/** Layer 2: occlusion where the shape meets the ground. */
export function occlusion(ctx: CanvasRenderingContext2D, box: Box, strength = 0.55): void {
  ctx.save();
  ctx.filter = `blur(${Math.round(box.w * 0.035)}px)`;
  ctx.fillStyle = `rgba(11,26,32,${strength})`;
  ctx.beginPath();
  ctx.ellipse(box.x + box.w / 2, box.y + box.h * 0.92, box.w * 0.5, box.h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Layer 3: light bouncing back up from the surface below. */
export function bounce(ctx: CanvasRenderingContext2D, box: Box, rig: LightRig): void {
  ctx.save();
  ctx.filter = `blur(${Math.round(box.w * 0.09)}px)`;
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = rig.bounce;
  ctx.beginPath();
  ctx.ellipse(box.x + box.w / 2, box.y + box.h * 0.8, box.w * 0.46, box.h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Layer 4: the specular highlight, on the key side. */
export function highlight(ctx: CanvasRenderingContext2D, box: Box, rig: LightRig, strength = 0.55): void {
  ctx.save();
  ctx.filter = `blur(${Math.round(box.w * 0.06)}px)`;
  ctx.globalAlpha = strength;
  const g = ctx.createRadialGradient(
    box.x + box.w * (0.5 + rig.kx * 0.34),
    box.y + box.h * (0.5 + rig.ky * 0.34),
    0,
    box.x + box.w * (0.5 + rig.kx * 0.34),
    box.y + box.h * (0.5 + rig.ky * 0.34),
    Math.max(box.w, box.h) * 0.42,
  );
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w * 0.5, box.h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let grainTile: HTMLCanvasElement | null = null;

/** Layer 5: a faint grain so flat fills stop reading as vector shapes. */
export function grain(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.035): void {
  if (!grainTile) {
    const tile = document.createElement('canvas');
    tile.width = 128;
    tile.height = 128;
    const tctx = tile.getContext('2d');
    if (tctx) {
      const data = tctx.createImageData(128, 128);
      for (let i = 0; i < data.data.length; i += 4) {
        const v = 128 + Math.round((Math.random() - 0.5) * 90);
        data.data[i] = v;
        data.data[i + 1] = v;
        data.data[i + 2] = v;
        data.data[i + 3] = 255;
      }
      tctx.putImageData(data, 0, 0);
    }
    grainTile = tile;
  }
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.globalCompositeOperation = 'overlay';
  const pattern = ctx.createPattern(grainTile, 'repeat');
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
