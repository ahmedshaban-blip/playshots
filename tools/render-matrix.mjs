// Renders a fixed matrix of project states through the app's own compose() and
// records a pixel hash per state. Two modes:
//   interactive=false  the export path (renderToCanvas / compose)
//   interactive=true   the stage path with the interaction caches
// Run before and after the patch: matrix A has to match exactly (export path
// untouched) and matrix B has to match matrix A (caches change no pixel).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const URL = process.env.APP || 'http://127.0.0.1:5173/';
const OUT = process.env.OUT || '/tmp/matrix.json';
const MODE = process.env.MODE || 'export'; // export | interactive

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
// The grain tile is 16k noise values drawn once per page load; seed Math.random
// before any app code so two runs produce identical pixels.
await page.evaluateOnNewDocument(() => {
  let seed = 12345;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
});
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2500));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /مثال|sample|تجربة/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 5000));

const result = await page.evaluate(async (mode) => {
  // The grain tile is noise built once per page load with Math.random; seed it so
  // two runs of the same code produce the same pixels and the hashes compare.
  let seed = 12345;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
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
  await new Promise((r) => setTimeout(r, 800));
  const screen = getImage(base.src);
  const device = frameForShot(screen);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 500));
  const frame = getImage(device.src);
  const palette = paletteFor(theme, null);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const hash = (data) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < data.length; i += 4) {
      h ^= data[i] + data[i + 1] * 3 + data[i + 2] * 7 + data[i + 3] * 11;
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16);
  };

  const states = [];
  const offsets = [
    [0, 0], [0.05, 0], [0.1, 0.02], [0.16, 0.05], [0.22, 0.08], [0.3, 0.12], [-0.12, -0.05], [-0.25, -0.1],
  ];
  for (const [ox, oy] of offsets) {
    for (const tilt of [0, -7, 12]) {
      for (const chrome of ['auto', 'on', 'off']) {
        states.push({ size: 'phone', ox, oy, tilt, chrome, inset: 0, quality: 1 });
      }
    }
  }
  states.push({ size: 'phone', ox: 0.1, oy: 0, tilt: 0, chrome: 'auto', inset: 0.03, quality: 1 });
  states.push({ size: 'phone', ox: 0.1, oy: 0, tilt: 0, chrome: 'auto', inset: 0.02, quality: 0.5 });
  states.push({ size: 'phone', ox: -0.2, oy: 0.1, tilt: 0, chrome: 'on', inset: 0, quality: 0.5 });
  for (const key of ['tab7', 'tab10', 'feature']) {
    for (const [ox, oy] of [[0, 0], [0.12, 0.04]]) {
      states.push({ size: key, ox, oy, tilt: 0, chrome: 'auto', inset: 0, quality: 1 });
      states.push({ size: key, ox, oy, tilt: -7, chrome: 'on', inset: 0.02, quality: 1 });
    }
  }
  for (const preset of ['showcase']) {
    states.push({ size: 'phone', ox: 0, oy: 0, tilt: 0, chrome: 'auto', inset: 0, quality: 1, preset });
    states.push({ size: 'phone', ox: 0.18, oy: 0.06, tilt: -7, chrome: 'auto', inset: 0, quality: 1, preset });
    states.push({ size: 'feature', ox: 0, oy: 0, tilt: 0, chrome: 'auto', inset: 0, quality: 1, preset });
  }

  const out = [];
  for (const s of states) {
    const size = sizeByKey(s.size);
    const shot = { ...base, offsetX: s.ox, offsetY: s.oy, tilt: s.tilt };
    const th = { ...theme, chrome: s.chrome, screenInset: s.inset, ...(s.preset ? { preset: s.preset } : {}) };
    const dev = frameForShot(screen);
    canvas.width = Math.max(2, Math.round(size.w * s.quality));
    canvas.height = Math.max(2, Math.round(size.h * s.quality));
    ctx.setTransform(s.quality, 0, 0, s.quality, 0, 0);
    const args = { size, shot, theme: th, screen, background: null, icon: null, frame, device: dev, palette, rtl: true };
    if (mode === 'interactive') args.interactive = true;
    compose(ctx, args);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    out.push({
      key: `${s.size}|ox${s.ox}|oy${s.oy}|t${s.tilt}|${s.chrome}|i${s.inset}|q${s.quality}|${s.preset ?? ''}`,
      hash: hash(data),
      w: canvas.width,
      h: canvas.height,
    });
  }
  return out;
}, MODE);

const mismatches = [];
const byKey = new Map(result.map((r) => [r.key, r]));
console.log(JSON.stringify({ mode: MODE, count: result.length, states: result }, null, 0));
fs.writeFileSync(OUT, JSON.stringify({ mode: MODE, count: result.length, states: result }, null, 1));
void mismatches;
void byKey;
await browser.close();
