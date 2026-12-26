/**
 * Does the uploaded screenshot already carry a status bar? Checked before any
 * bar is drawn, so a capture with its own bar never gets a second one. The test
 * is the spec's: the top 7-8% band with small high-contrast glyphs at the edges.
 */
export function detectStatusBar(img: HTMLImageElement | null): boolean {
  if (!img?.naturalWidth || !img.naturalHeight) return false;
  const width = 128;
  const height = Math.max(8, Math.round((img.naturalHeight / img.naturalWidth) * width));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.drawImage(img, 0, 0, width, height);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, width, height).data;
  } catch {
    return false;
  }

  const bandRows = Math.max(3, Math.round(height * 0.078));
  const lum = (i: number) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  const edges = [
    [0, Math.round(width * 0.34)],
    [Math.round(width * 0.66), width],
  ];
  let hits = 0;
  for (const [x0, x1] of edges) {
    let sum = 0;
    let n = 0;
    for (let y = 0; y < bandRows; y++) {
      for (let x = x0; x < x1; x++) {
        sum += lum((y * width + x) * 4);
        n++;
      }
    }
    const mean = sum / Math.max(1, n);
    let contrast = 0;
    for (let y = 0; y < bandRows; y++) {
      for (let x = x0; x < x1; x++) {
        if (Math.abs(lum((y * width + x) * 4) - mean) > 45) contrast++;
      }
    }
    if (contrast / Math.max(1, n) > 0.02) hits++;
  }
  return hits === 2;
}
