// Microbenchmarks the compose path with real arguments, straight from the app's
// own modules on the dev server: analyzeCapture, warpPlate, compose at full and
// at the drag quality, and the plate build. Also checks whether the app's wheel
// handler can actually prevent the browser default (React registers it passive).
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

const out = await page.evaluate(async () => {
  const { SIZES, sizeByKey } = await import('/src/domain/model/sizes.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const { brandTheme } = await import('/src/domain/rules/brand.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const { analyzeCapture } = await import('/src/render/canvas/capture-profile.ts');
  const { warpPlate } = await import('/src/render/canvas/warp.ts');
  const { deviceQuad } = await import('/src/render/canvas/homography.ts');
  const { compose } = await import('/src/render/canvas/compose.ts');
  const { geometry } = await import('/src/domain/rules/layout.ts');
  await document.fonts.ready;

  const shots = await sampleShots();
  const shot = shots[0];
  const { loadSettings } = await import('/src/data/storage/settings.ts');
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  ensureImage(shot.src);
  await new Promise((r) => setTimeout(r, 600));
  const screen = getImage(shot.src);
  const device = frameForShot(screen);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 400));
  const frame = getImage(device.src);
  const palette = paletteFor(theme, null);
  const args = { size, shot, theme, screen, background: null, icon: null, frame, device, palette, rtl: true };

  const time = (n, fn) => {
    const runs = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      fn();
      runs.push(performance.now() - t0);
    }
    runs.sort((a, b) => a - b);
    return { n, median: Math.round(runs[Math.floor(n / 2)] * 10) / 10, min: Math.round(runs[0] * 10) / 10, max: Math.round(runs[n - 1] * 10) / 10 };
  };

  const geo = geometry(size, shot, theme, true);
  const phoneW = geo.phone.w;
  const phoneH = geo.phone.h;
  const plateW = Math.round(phoneW * 1.6);
  const plateH = Math.round(phoneH * 1.6);

  // a plate of the exact size paintDevice builds, filled with the real capture
  const plate = document.createElement('canvas');
  plate.width = plateW;
  plate.height = plateH;
  const pctx = plate.getContext('2d');
  pctx.scale(1.6, 1.6);
  pctx.drawImage(screen, 0, 0, phoneW, phoneH);

  const quad = deviceQuad(geo.phone.cx, geo.phone.cy, phoneW, phoneH, 0, 0);

  const full = document.createElement('canvas');
  full.width = size.w;
  full.height = size.h;
  const fctx = full.getContext('2d');

  const half = document.createElement('canvas');
  half.width = Math.round(size.w * 0.5);
  half.height = Math.round(size.h * 0.5);
  const hctx = half.getContext('2d');
  hctx.setTransform(0.5, 0, 0, 0.5, 0, 0);

  const results = {
    capture: screen ? [screen.naturalWidth, screen.naturalHeight] : null,
    design: [size.w, size.h],
    phone: [phoneW, phoneH],
    plate: [plateW, plateH],
    analyzeCapture: time(15, () => analyzeCapture(screen, [0.344, 0.656])),
    warpPlate: time(8, () => warpPlate(fctx, plate, quad)),
    composeFull: time(5, () => compose(fctx, args)),
    composeHalf: time(5, () => compose(hctx, args)),
    composeNoScreen: time(5, () => compose(fctx, { ...args, screen: null })),
    drawScreenOnly: time(5, () => fctx.drawImage(screen, 0, 0, size.w, size.h)),
    filterBlur1: time(5, () => {
      fctx.save();
      fctx.filter = 'blur(30px)';
      fctx.fillStyle = 'rgba(15,23,42,0.3)';
      fctx.beginPath();
      fctx.ellipse(500, 800, 300, 80, 0, 0, Math.PI * 2);
      fctx.fill();
      fctx.restore();
    }),
  };

  // can the app's own wheel handler cancel the browser default?
  const canvas = document.querySelector('.stage-canvas');
  const ev = new WheelEvent('wheel', { deltaY: -60, clientX: 800, clientY: 500, bubbles: true, cancelable: true });
  canvas.dispatchEvent(ev);
  results.wheelDefaultPrevented = ev.defaultPrevented;

  // what React actually registered
  results.listeners = (() => {
    try {
      const root = document.getElementById('root').firstElementChild;
      return 'n/a';
    } catch { return 'n/a'; }
  })();
  return results;
});

console.log('MICRO', JSON.stringify(out, null, 1));
const dbg = await (async () => {
  const client = await page.target().createCDPSession();
  await client.send('DOM.enable');
  const { root } = await client.send('DOM.getDocument', { depth: -1 });
  const found = [];
  async function walk(node) {
    if (node.nodeType === 1) {
      try {
        const { object } = await client.send('DOM.resolveNode', { nodeId: node.nodeId });
        const { listeners } = await client.send('DOMDebugger.getEventListeners', { objectId: object.objectId });
        for (const l of listeners) if (['wheel', 'pointermove', 'touchmove'].includes(l.type)) found.push({ type: l.type, passive: l.passive, once: l.once, useCapture: l.useCapture });
      } catch {}
    }
    for (const c of node.children || []) await walk(c);
  }
  await walk(root);
  return found;
})();

console.log(JSON.stringify({ ...out, domListeners: dbg }, null, 1));
fs.writeFileSync('/tmp/micro.json', JSON.stringify({ ...out, domListeners: dbg }, null, 1));
await browser.close();
