import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2', timeout: 30000 });
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => /مثال/.test(b.textContent || ''));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 4000));
const out = await page.evaluate(async () => {
  const thumb = document.querySelector('.shot-thumb');
  const src = thumb?.getAttribute('src') || '';
  const mod = await import('/src/render/image-cache.ts');
  const img = mod.getImage(src);
  const canvas = document.querySelector('canvas.stage-canvas');
  const ctx = canvas.getContext('2d');
  const d = ctx.getImageData(Math.round(canvas.width * 0.45), Math.round(canvas.height * 0.45), 40, 40).data;
  let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
  return { srcLen: src.length, cached: Boolean(img), cachedW: img?.naturalWidth ?? 0, centerAvg: sum / (d.length / 4) / 3, cw: canvas.width, ch: canvas.height };
});
console.log(out);
await browser.close();
