// Renders the same export twice - the old tagline treatment and the new default -
// crops the lockup from each and writes one before/after image.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const URL = process.env.APP || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2500));

const payload = await page.evaluate(async () => {
  const { sizeByKey } = await import('/src/domain/model/sizes.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const { brandTheme } = await import('/src/domain/rules/brand.ts');
  const { loadSettings } = await import('/src/data/storage/settings.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const { renderToCanvas } = await import('/src/render/canvas/compose.ts');
  await document.fonts.ready;
  const shots = await sampleShots();
  const base = shots[0];
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  ensureImage(base.src);
  await new Promise((r) => setTimeout(r, 1200));
  const screen = getImage(base.src);
  const device = frameForShot(screen);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 600));
  const frame = getImage(device.src);
  const palette = paletteFor(theme, null);
  const size = sizeByKey('phone');
  const tagline = 'أخبارك في مكان واحد';
  const shotsToRender = [
    { title: 'BEFORE - weight 600, #475467', t: { ...theme, tagline, taglineWeight: 600, taglineColor: '#475467' } },
    { title: 'AFTER (A) - weight 700, the name ink', t: { ...theme, tagline } },
  ];
  return shotsToRender.map((s) => {
    const canvas = renderToCanvas({ size, shot: base, theme: s.t, screen, background: null, icon: null, frame, device, palette, rtl: true });
    const crop = document.createElement('canvas');
    crop.width = 1080; crop.height = 430;
    crop.getContext('2d').drawImage(canvas, 0, 0, 1080, 430, 0, 0, 1080, 430);
    return { title: s.title, crop: crop.toDataURL('image/png') };
  });
});

const stitched = await page.evaluate(async (rows) => {
  const imgs = await Promise.all(rows.map((v) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = v.crop; })));
  const W = 1080 * 2, rowH = 430 * 2, labelH = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = (rowH + labelH) * imgs.length + 16;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  imgs.forEach((img, i) => {
    const y = i * (rowH + labelH) + 8;
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(rows[i].title, 24, y + 14);
    ctx.drawImage(img, 0, y + labelH, W, rowH);
  });
  return canvas.toDataURL('image/png');
}, payload);

fs.writeFileSync('/downloads/tagline-before-after.png', Buffer.from(stitched.split(',')[1], 'base64'));
console.log('ok');
await browser.close();
