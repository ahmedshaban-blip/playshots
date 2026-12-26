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
  await document.fonts.ready;
  const shots = await sampleShots();
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  const make = (kind) => {
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 2340;
    const x = c.getContext('2d');
    if (kind === 'light') {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1080, 2340);
      x.fillStyle = '#0e4754'; x.fillRect(60, 20, 90, 90);
      x.strokeStyle = '#d0d5dd'; x.lineWidth = 4;
      x.beginPath(); x.arc(900, 64, 34, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(990, 64, 34, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#0e4754'; x.fillRect(60, 200, 960, 260);
    } else if (kind === 'dark') {
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, 1080, 2340);
      x.fillStyle = '#1b2536'; x.fillRect(60, 180, 960, 300);
    } else {
      const g = x.createLinearGradient(0, 0, 0, 900);
      g.addColorStop(0, '#0e4754'); g.addColorStop(1, '#7fe3c8');
      x.fillStyle = g; x.fillRect(0, 0, 1080, 2340);
    }
    return c;
  };
  const res = [];
  for (const kind of ['light', 'dark', 'gradient']) {
    const c = make(kind);
    const img = new Image();
    img.src = c.toDataURL('image/png');
    await img.decode();
    const device = frameForShot(img);
    ensureImage(device.src);
    await new Promise((r) => setTimeout(r, 600));
    const canvas = renderToCanvas({ size, shot: shots[0], theme: { ...theme, chrome: 'on' }, screen: img, background: null, icon: null, frame: getImage(device.src), device, palette: paletteFor(theme, null), rtl: true });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const at = (X, y) => { const i = (y * canvas.width + X) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const rows = [];
    for (let y = 452; y <= 470; y++) rows.push(`${y}:${at(700, y).join(',')}`);
    // chrome ink: pixels far from the band colour inside the band, both sides
    const band = at(700, 460);
    let ink = 0;
    let inkLuma = 0;
    for (let y = 452; y < 478; y++) for (let X = 250; X < 830; X++) {
      const v = at(X, y);
      const d = Math.abs(v[0] - band[0]) + Math.abs(v[1] - band[1]) + Math.abs(v[2] - band[2]);
      if (d > 120) { ink++; inkLuma += v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722; }
    }
    const cc = document.createElement('canvas');
    cc.width = 1080 * 3; cc.height = 130 * 3;
    const cctx = cc.getContext('2d');
    cctx.imageSmoothingEnabled = false;
    cctx.drawImage(canvas, 0, 430, 1080, 130, 0, 0, cc.width, cc.height);
    res.push({ kind, rows, band, ink, inkLuma: ink ? Math.round(inkLuma / ink) : 0, crop: cc.toDataURL('image/png') });
  }
  return res;
});
for (const r of out) {
  fs.writeFileSync(`/downloads/band-${r.kind}-3x.png`, Buffer.from(r.crop.split(',')[1], 'base64'));
  console.log(`== ${r.kind} band@700=${r.band.join(',')} inkPx=${r.ink} inkLuma=${r.inkLuma}`);
  console.log('   ' + r.rows.join('  '));
}
await browser.close();
