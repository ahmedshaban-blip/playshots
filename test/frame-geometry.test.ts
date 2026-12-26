import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { DEVICE_FRAMES } from '../src/render/canvas/frames.ts';

/**
 * I8: the frame asset must match the geometry the compositor claims, or the
 * reserved band is measured from the wrong hardware.
 */
async function measure(pngPath: string): Promise<{ span: [number, number]; bottom: number }> {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage();
    const b64 = fs.readFileSync(pngPath).toString('base64');
    return await page.evaluate(async (data) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2d context');
      ctx.drawImage(img, 0, 0);
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

      // the opening is the transparent run through the middle of the body
      const midY = Math.floor(canvas.height / 2);
      const midX = Math.floor(canvas.width / 2);
      // a column clear of the cutout, so the opening's top edge is the glass, not the island
      const sideX = Math.round(canvas.width * 0.2);
      let x0 = midX;
      let x1 = midX;
      let y0 = midY;
      let y1 = midY;
      while (x0 > 0 && px[(midY * canvas.width + x0 - 1) * 4 + 3] === 0) x0--;
      while (x1 < canvas.width - 1 && px[(midY * canvas.width + x1 + 1) * 4 + 3] === 0) x1++;
      y0 = midY;
      y1 = midY;
      while (y0 > 0 && px[((y0 - 1) * canvas.width + sideX) * 4 + 3] === 0) y0--;
      while (y1 < canvas.height - 1 && px[((y1 + 1) * canvas.width + sideX) * 4 + 3] === 0) y1++;
      // the cutout is the dark opaque block sitting inside that opening
      let cx0 = canvas.width;
      let cx1 = 0;
      let cy1 = 0;
      // the cutout is the widest dark run per row inside the opening's top band
      for (let y = y0; y < y0 + Math.round((y1 - y0) * 0.2); y++) {
        let runStart = -1;
        let bestStart = -1;
        let bestLen = 0;
        for (let x = x0; x < x1; x++) {
          const i = (y * canvas.width + x) * 4;
          const lum = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
          const dark = px[i + 3] > 200 && lum < 22;
          if (dark && runStart < 0) runStart = x;
          if ((!dark || x === x1 - 1) && runStart >= 0) {
            const len = x - runStart;
            if (len > bestLen) {
              bestLen = len;
              bestStart = runStart;
            }
            runStart = -1;
          }
        }
        if (bestLen > (x1 - x0) * 0.2) {
          if (bestStart < cx0) cx0 = bestStart;
          if (bestStart + bestLen > cx1) cx1 = bestStart + bestLen;
          if (y > cy1) cy1 = y;
        }
      }
      const openingW = x1 - x0;
      const openingH = y1 - y0;
      return {
        span: [(cx0 - x0) / openingW, (cx1 - x0) / openingW] as [number, number],
        bottom: (cy1 - y0) / openingH,
      };
    }, b64);
  } finally {
    await browser.close();
  }
}

test('I8: the iPhone frame matches its declared cutout geometry', async () => {
  const frame = DEVICE_FRAMES[0];
  const got = await measure('public/frame-iphone.png');
  assert.ok(Math.abs(got.span[0] - frame.cutoutSpan[0]) < 0.02, `left ${got.span[0].toFixed(3)} vs ${frame.cutoutSpan[0]}`);
  assert.ok(Math.abs(got.span[1] - frame.cutoutSpan[1]) < 0.02, `right ${got.span[1].toFixed(3)} vs ${frame.cutoutSpan[1]}`);
  assert.ok(Math.abs(got.bottom - frame.cutoutBottom) < 0.02, `bottom ${got.bottom.toFixed(3)} vs ${frame.cutoutBottom}`);
});
