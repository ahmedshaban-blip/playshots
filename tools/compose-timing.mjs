// Times compose() on a real sample capture at the phone preset, alternating the
// shot offset so every call takes the full path (plate build + warp), and again
// with the offset fixed so the caches do their job. Reports median ms.
import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2500));

const out = await page.evaluate(async () => {
  const { sizeByKey } = await import('/src/domain/model/sizes.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const { brandTheme } = await import('/src/domain/rules/brand.ts');
  const { loadSettings } = await import('/src/data/storage/settings.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const { compose } = await import('/src/render/canvas/compose.ts');
  await document.fonts.ready;
  const shots = await sampleShots();
  const base = shots[0];
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  ensureImage(base.src);
  await new Promise((r) => setTimeout(r, 1200));
  const screen = getImage(base.src);
  const device = frameForShot(screen);
  const palette = paletteFor(theme, null);
  const size = sizeByKey('phone');
  const canvas = document.createElement('canvas');
  canvas.width = size.w; canvas.height = size.h;
  const ctx = canvas.getContext('2d');
  const time = (label, offsets) => {
    const ms = [];
    for (let i = 0; i < 24; i++) {
      const shot = { ...base, offsetX: offsets[i % offsets.length][0], offsetY: offsets[i % offsets.length][1] };
      const t0 = performance.now();
      compose(ctx, { size, shot, theme, screen, background: null, icon: null, frame: null, device, palette, rtl: true });
      ms.push(performance.now() - t0);
    }
    ms.sort((a, b) => a - b);
    return { label, median: +ms[12].toFixed(1), p90: +ms[21].toFixed(1) };
  };
  const moving = [[0, 0], [0.03, 0], [0.06, 0.01], [0.09, 0.02], [0.12, 0.03], [0.15, 0.04]];
  return [time('cold: offset changes each call', moving), time('warm: same offset', [[0.06, 0.01]])];
});
console.log(JSON.stringify(out));
await browser.close();
