// Function-level self-time for the compose path: profiles 10 real composes, 10
// warpPlate calls and 10 analyzeCapture calls, then reports the top functions by
// self time. Run against the dev server so names survive.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const URL = process.env.APP || 'http://127.0.0.1:5173/';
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
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /مثال|sample|تجربة/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 5000));

const client = await page.target().createCDPSession();
await client.send('Profiler.enable');
await client.send('Profiler.setSamplingInterval', { interval: 100 });

async function prof(label, run) {
  await client.send('Profiler.start');
  await page.evaluate(run);
  const { profile } = await client.send('Profiler.stop');
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas || [];
  for (let i = 0; i < profile.samples.length; i++) {
    const node = byId.get(profile.samples[i]);
    if (!node) continue;
    const cf = node.callFrame;
    const key = `${cf.functionName || '(anon)'}:${cf.lineNumber + 1}`;
    self.set(key, (self.get(key) || 0) + (dt[i] || 0));
  }
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  return {
    label,
    totalMs: Math.round(total / 1000),
    top: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => [k, Math.round(v / 1000)]),
  };
}

// build args once on window
await page.evaluate(async () => {
  const { sizeByKey } = await import('/src/domain/model/sizes.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const { brandTheme } = await import('/src/domain/rules/brand.ts');
  const { loadSettings } = await import('/src/data/storage/settings.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const { geometry } = await import('/src/domain/rules/layout.ts');
  await document.fonts.ready;
  const shots = await sampleShots();
  const shot = shots[0];
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  ensureImage(shot.src);
  await new Promise((r) => setTimeout(r, 700));
  const screen = getImage(shot.src);
  const device = frameForShot(screen);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 500));
  const frame = getImage(device.src);
  const geo = geometry(size, shot, theme, true);
  const full = document.createElement('canvas');
  full.width = size.w;
  full.height = size.h;
  const half = document.createElement('canvas');
  half.width = size.w / 2;
  half.height = size.h / 2;
  half.getContext('2d').setTransform(0.5, 0, 0, 0.5, 0, 0);
  window.__args = { size, shot, theme, screen, background: null, icon: null, frame, device, palette: paletteFor(theme, null), rtl: true };
  window.__full = full;
  window.__half = half;
  window.__geo = geo;
  window.__plate = (() => {
    const p = document.createElement('canvas');
    p.width = Math.round(geo.phone.w * 1.6);
    p.height = Math.round(geo.phone.h * 1.6);
    const c = p.getContext('2d');
    c.scale(1.6, 1.6);
    c.drawImage(screen, 0, 0, geo.phone.w, geo.phone.h);
    return p;
  })();
  const { deviceQuad } = await import('/src/render/canvas/homography.ts');
  window.__quad = deviceQuad(geo.phone.cx, geo.phone.cy, geo.phone.w, geo.phone.h, 0, 0);
  window.__compose = (await import('/src/render/canvas/compose.ts')).compose;
  window.__warp = (await import('/src/render/canvas/warp.ts')).warpPlate;
  window.__analyze = (await import('/src/render/canvas/capture-profile.ts')).analyzeCapture;
});

const runs = [
  ['compose x10 (full)', () => { for (let i = 0; i < 10; i++) window.__compose(window.__full.getContext('2d'), window.__args); }],
  ['compose x10 (half)', () => { for (let i = 0; i < 10; i++) window.__compose(window.__half.getContext('2d'), window.__args); }],
  ['warpPlate x10', () => { for (let i = 0; i < 10; i++) window.__warp(window.__full.getContext('2d'), window.__plate, window.__quad); }],
  ['analyzeCapture x10', () => { for (let i = 0; i < 10; i++) window.__analyze(window.__args.screen, [0.344, 0.656]); }],
  ['compose x10 (no screen)', () => { for (let i = 0; i < 10; i++) window.__compose(window.__full.getContext('2d'), { ...window.__args, screen: null }); }],
];

const out = [];
for (const [label, fn] of runs) {
  // warm
  await page.evaluate(fn);
  out.push(await prof(label, fn));
}
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync('/tmp/micro2.json', JSON.stringify(out, null, 1));
await browser.close();
