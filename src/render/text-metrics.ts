/**
 * The ink a headline actually occupies, measured from the canvas rather than
 * assumed from the nominal font size. Two faces at the same px size do not read
 * the same size, and neither do two weights of one face, so the store
 * readability number has to come from the drawn glyphs.
 */
let scratch: CanvasRenderingContext2D | null = null;

function ctx2d(): CanvasRenderingContext2D | null {
  if (scratch) return scratch;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 8;
  scratch = canvas.getContext('2d');
  return scratch;
}

/**
 * Height of the drawn glyphs in px: ascent above the baseline plus descent below
 * it, for the text as it will be set. Falls back to the nominal size when there
 * is no canvas (a test process) so callers never see NaN.
 */
export function measureInkHeight(text: string, font: string, weight: number, px: number): number {
  const ctx = ctx2d();
  if (!ctx || !px) return px;
  const sample = text.trim() || 'أب';
  ctx.font = `${weight || 400} ${px}px ${font}`;
  const m = ctx.measureText(sample);
  const ink = (m.actualBoundingBoxAscent || 0) + (m.actualBoundingBoxDescent || 0);
  return ink > 0 ? ink : px;
}
