// His kind of capture: app content from the very top, white background, header
// icons near the left. The band must be one flat colour equal to that background,
// with no streaks, and the chrome must still be drawn.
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
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 2340;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1080, 2340);
  // his app's header: an avatar block and two round buttons near the top
  x.fillStyle = '#0e4754'; x.fillRect(60, 20, 90, 90);
  x.fillStyle = '#ffffff'; x.font = '700 40px system-ui'; x.fillText('AS', 78, 82);
  x.strokeStyle = '#d0d5dd'; x.lineWidth = 4;
  x.beginPath(); x.arc(900, 64, 34, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(990, 64, 34, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#0e4754'; x.fillRect(60, 200, 960, 260);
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
  for (let y = 440; y <= 480; y++) rows.push(`${y}:${at(330, y).join(',')}/${at(560, y).join(',')}`);
  let ink = 0;
  for (let y = 452; y < 482; y++) for (let X = 260; X < 820; X++) { const v = at(X, y); if (v[0] < 120 && v[1] < 120) ink++; }
  const cc = document.createElement('canvas');
  cc.width = 1080 * 3; cc.height = 120 * 3;
  const cctx = cc.getContext('2d');
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(canvas, 0, 430, 1080, 120, 0, 0, cc.width, cc.height);
  return { rows, ink, crop: cc.toDataURL('image/png') };
});
fs.writeFileSync('/downloads/band-flat-3x.png', Buffer.from(out.crop.split(',')[1], 'base64'));
console.log(JSON.stringify({ ink: out.ink, rows: out.rows }, null, 0));
await browser.close();
