// Acceptance for "the strip is the screen": three captures, the rows across the
// top of the screen with the diff between consecutive rows, and a 3x crop of the
// gradient case.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const URL = process.env.APP || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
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
  const { renderToCanvas } = await import('/src/render/canvas/compose.ts');
  const { analyzeCapture } = await import('/src/render/canvas/capture-profile.ts');
  await document.fonts.ready;
  const shots = await sampleShots();
  const theme0 = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  const palette = paletteFor(theme0, null);
  const make = (kind) => {
    const W = 1080, H = 2340;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    if (kind === 'solid') { x.fillStyle = '#f9fafc'; x.fillRect(0, 0, W, H); }
    if (kind === 'gradient') {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#101828'); g.addColorStop(0.35, '#f9fafc'); g.addColorStop(1, '#f9fafc');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    }
    if (kind === 'ownbar') {
      x.fillStyle = '#f9fafc'; x.fillRect(0, 0, W, H);
      const g = x.createLinearGradient(0, 0, 0, 96);
      g.addColorStop(0, 'rgb(227,228,230)'); g.addColorStop(0.5, 'rgb(206,207,209)'); g.addColorStop(1, 'rgb(226,227,229)');
      x.fillStyle = g; x.fillRect(0, 0, W, 96);
      // its own clock and battery, so the profile calls it a bar
      x.fillStyle = '#0b1220';
      x.font = '600 34px system-ui, sans-serif';
      x.fillText('9:41', 60, 66);
      x.fillRect(880, 42, 60, 26);
      x.fillRect(952, 48, 6, 14);
      x.fillRect(800, 46, 34, 22);
    }
    return c;
  };
  const res = [];
  for (const kind of ['solid', 'gradient', 'ownbar']) {
    const c = make(kind);
    const img = new Image();
    img.src = c.toDataURL('image/png');
    await img.decode();
    const profile = analyzeCapture(c.getContext('2d').getImageData(0, 0, 1080, 2340).data, 1080, 2340);
    const device = frameForShot(img);
    ensureImage(device.src);
    await new Promise((r) => setTimeout(r, 500));
    const canvas = renderToCanvas({ size, shot: shots[0], theme: { ...theme0, chrome: 'on' }, screen: img, background: null, icon: null, frame: getImage(device.src), device, palette, rtl: true });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const at = (x, y) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    // the screen's top edge: the first bright row after the dark bezel margin
    let top = -1;
    let lastDark = -1;
    for (let y = 400; y < 600; y++) {
      const v = at(330, y);
      if (v[0] + v[1] + v[2] < 200) lastDark = y;
      if (lastDark > 0 && y > lastDark && v[0] + v[1] + v[2] > 500) { top = y; break; }
    }
    const rows = [];
    for (let y = top - 2; y <= top + 14; y++) rows.push([y, at(330, y)]);
    const diffs = [];
    for (let y = top; y < top + 12; y++) {
      const a = at(330, y), b = at(330, y + 1);
      diffs.push(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])));
    }
    let crop = null;
    if (kind === 'gradient') {
      const cc = document.createElement('canvas');
      cc.width = 1080 * 3; cc.height = 200 * 3;
      const cctx = cc.getContext('2d');
      cctx.imageSmoothingEnabled = false;
      cctx.drawImage(canvas, 0, Math.max(0, top - 30), 1080, 200, 0, 0, cc.width, cc.height);
      crop = cc.toDataURL('image/png');
    }
    res.push({ kind, ownBar: profile.ownBar, top, rows, diffs, maxDiff: Math.max(...diffs), crop });
  }
  return res;
});

for (const r of out) {
  console.log(`== ${r.kind} ownBar=${r.ownBar} screenTop=${r.top} maxAdjacentDiff=${r.maxDiff}`);
  console.log('   ' + r.rows.map(([y, v]) => `${y}:${v.join(',')}`).join('  '));
}
const grad = out.find((r) => r.kind === 'gradient');
if (grad?.crop) {
  fs.writeFileSync('/downloads/strip-gradient-3x.png', Buffer.from(grad.crop.split(',')[1], 'base64'));
  console.log('wrote crop');
}
await browser.close();
