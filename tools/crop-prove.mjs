// A capture with a grey band over white content: the crop field must move the
// strip at 0, at the detected value, and past the bar.
import puppeteer from 'puppeteer-core';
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
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 2340;
  const x = c.getContext('2d');
  x.fillStyle = '#f9fafc'; x.fillRect(0, 0, 1080, 2340);
  x.fillStyle = '#d7d8da'; x.fillRect(0, 0, 1080, 120);   // the app's own grey bar
  const img = new Image();
  img.src = c.toDataURL('image/png');
  await img.decode();
  const detected = analyzeCapture(img, [0.35, 0.65]).barPx;
  const device = frameForShot(img);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 600));
  const res = [];
  for (const [label, crop] of [['crop 0', 0], ['detected', detected], ['past the bar', 130]]) {
    const canvas = renderToCanvas({ size, shot: { ...shots[0], cropTopPx: crop }, theme: { ...theme, chrome: 'on' }, screen: img, background: null, icon: null, frame: getImage(device.src), device, palette: paletteFor(theme, null), rtl: true });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const at = (X, y) => { const i = (y * canvas.width + X) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    let lastDark = -1;
    for (let y = 400; y < 600; y++) { const v = at(330, y); if (v[0] + v[1] + v[2] < 200) lastDark = y; }
    const rows = [];
    for (let y = lastDark + 1; y <= lastDark + 8; y++) rows.push(at(330, y).join(','));
    res.push({ label, crop, rows });
  }
  return { detected, res };
});
console.log('detected bar px:', out.detected);
for (const r of out.res) console.log(` ${r.label} (cropTopPx=${r.crop}): ${r.rows.join('  ')}`);
await browser.close();
