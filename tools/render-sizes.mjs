import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const URL = process.env.APP || 'http://localhost:5174/';
const TAG = process.env.TAG || 'after';
const KEYS = (process.env.KEYS || 'tab7,tab10').split(',');

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await page.evaluate(() => document.fonts.ready);

const out = await page.evaluate(async (keys) => {
  const { compose } = await import('/src/render/canvas/compose.ts');
  const { SIZES } = await import('/src/domain/model/sizes.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const { brandTheme } = await import('/src/domain/rules/brand.ts');
  const { loadSettings } = await import('/src/data/storage/settings.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const shots = await sampleShots();
  const shot = shots[0];
  await ensureImage(shot.src);
  await ensureImage(shot.bg);
  const settings = loadSettings();
  const theme = brandTheme(DEFAULT_THEME, settings);
  await ensureImage(settings.icon);
  const icon = getImage(settings.icon);
  const palette = paletteFor(theme, icon);
  const screen = getImage(shot.src);
  const background = getImage(shot.bg);
  const device = frameForShot(screen);
  const frame = device ? getImage(device.src) : null;
  const out = {};
  for (const size of SIZES.filter((s) => keys.includes(s.key))) {
    const canvas = document.createElement('canvas');
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext('2d');
    window.__copy = [];
    compose(ctx, { size, shot, theme, screen, background, icon, frame, device, palette, rtl: true });
    const rec = window.__copy[window.__copy.length - 1];
    out[size.key] = { data: canvas.toDataURL('image/png'), gap: rec.frame ? rec.frame.gap : null, brandBottom: Math.round(rec.brand.bottom), frameTop: rec.frame ? rec.frame.top : null };
  }
  return out;
}, KEYS);

for (const [key, v] of Object.entries(out)) {
  const b64 = v.data.split(',')[1];
  const path = `/downloads/gap-${TAG}-${key}.png`;
  fs.writeFileSync(path, Buffer.from(b64, 'base64'));
  console.log(key, 'gap', v.gap, 'brandBottom', v.brandBottom, 'frameTop', v.frameTop, '->', path);
}
await browser.close();
