/** One scratch context for measuring what the glyphs actually ink. */
let canvas: HTMLCanvasElement | null = null;

export function inkCtx(): CanvasRenderingContext2D | null {
  if (!canvas) canvas = document.createElement('canvas');
  return canvas.getContext('2d');
}
