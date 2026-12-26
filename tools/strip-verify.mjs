import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const URL = process.env.APP || 'http://127.0.0.1:5174/';
const TAG = process.env.TAG || 'new';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2500));
const out = await page.evaluate(async (GRADIENT) => {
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
  const size = sizeByKey('phone');
  ensureImage(base.src);
  await new Promise((r) => setTimeout(r, 1200));
  const wc = document.createElement('canvas');
  wc.width = 1080; wc.height = 2340;
  const wctx = wc.getContext('2d');
  wctx.fillStyle = '#f9fafc';
  wctx.fillRect(0, 0, 1080, 2340);
  if (GRADIENT) {
    const g = wctx.createLinearGradient(0, 0, 0, 500);
    g.addColorStop(0, '#101828');
    g.addColorStop(1, '#f9fafc');
    wctx.fillStyle = g;
    wctx.fillRect(0, 0, 1080, 500);
  }
  const white = new Image();
  white.src = wc.toDataURL('image/png');
  await white.decode();
  const screen = white;
  const device = frameForShot(getImage(base.src) || screen);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 600));
  const canvas = renderToCanvas({ size, shot: base, theme: { ...theme, chrome: 'on' }, screen, background: null, icon: null, frame: getImage(device.src), device, palette: paletteFor(theme, null), rtl: true });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const at = (x, y) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  let lastDark = -1;
  for (let y = 400; y < 600; y++) { const v = at(330, y); if (v[0] + v[1] + v[2] < 200) lastDark = y; }
  const rows = [];
  for (let y = lastDark - 1; y <= lastDark + 26; y++) rows.push(`${y}:${at(330, y).join(',')}`);
  // ink in the status band: pixels darker than 120 inside the band, left and right thirds
  let ink = 0;
  for (let y = lastDark + 1; y < lastDark + 24; y++) {
    for (let x = 260; x < 820; x++) { const v = at(x, y); if (v[0] < 120 && v[1] < 120) ink++; }
  }
  const crop = (x, y, w2, h2, scale) => {
    const c = document.createElement('canvas');
    c.width = w2 * scale; c.height = h2 * scale;
    const cc = c.getContext('2d');
    cc.imageSmoothingEnabled = false;
    cc.drawImage(canvas, x, y, w2, h2, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  };
  return { rows, ink, notch: crop(430, lastDark - 10, 260, 90, 3), bar: crop(180, lastDark - 2, 760, 40, 3) };
}, Boolean(process.env.GRAD));
fs.writeFileSync(`/downloads/strip-${TAG}-notch.png`, Buffer.from(out.notch.split(',')[1], 'base64'));
fs.writeFileSync(`/downloads/strip-${TAG}-bar.png`, Buffer.from(out.bar.split(',')[1], 'base64'));
console.log(JSON.stringify({ tag: TAG, ink: out.ink, rows: out.rows }));
await browser.close();
