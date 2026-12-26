// Measures the nav bar band and the drawn glyph box in a rendered export, so the
// space above and below the glyphs can be compared in pixels.
import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'http://127.0.0.1:5174/';
const CHROME = process.env.CHROME || 'auto';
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
const out = await page.evaluate(async (chromeMode) => {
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
  // A capture with no bar of its own, so our nav bar is the one drawn.
  const sc = document.createElement('canvas');
  sc.width = 1080; sc.height = 1500;
  const sctx = sc.getContext('2d');
  sctx.fillStyle = '#f9fafc';
  sctx.fillRect(0, 0, 1080, 1500);
  const synthetic = new Image();
  synthetic.src = sc.toDataURL('image/png');
  await synthetic.decode();
  const shots = await sampleShots();
  const base = shots[0];
  const theme = { ...brandTheme(DEFAULT_THEME, loadSettings()), chrome: chromeMode };
  ensureImage(base.src);
  await new Promise((r) => setTimeout(r, 1200));
  const screen = synthetic;
  const device = frameForShot(screen);
  const palette = paletteFor(theme, null);
  const size = sizeByKey('phone');
  const canvas = renderToCanvas({ size, shot: base, theme, screen, background: null, icon: null, frame: null, device, palette, rtl: true });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const at = (x, y) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  // the nav band is the dark region near the bottom of the screen
  let bandTop = -1, bandBottom = -1;
  for (let y = canvas.height - 1; y > canvas.height * 0.5; y--) {
    const dark = at(540, y).every((v) => v < 40);
    if (dark && bandBottom < 0) bandBottom = y;
    if (!dark && bandBottom > 0) { bandTop = y + 1; break; }
  }
  let inkTop = -1, inkBottom = -1;
  for (let y = bandTop + 6; y <= bandBottom - 6; y++) {
    let n = 0;
    for (let x = 340; x < 740; x += 2) {
      const [r, g, b] = at(x, y);
      if (r > 170 && g > 170 && b > 170) n++;
    }
    if (n >= 6 && inkTop < 0) inkTop = y;
    if (n >= 6) inkBottom = y;
  }
  // 3x crop of the band, for the eye
  const crop = document.createElement('canvas');
  crop.width = 1080 * 3; crop.height = Math.max(1, (bandBottom - bandTop + 1)) * 3;
  const cc = crop.getContext('2d');
  cc.imageSmoothingEnabled = false;
  cc.drawImage(canvas, 0, bandTop, 1080, bandBottom - bandTop + 1, 0, 0, crop.width, crop.height);
  const url = crop.toDataURL('image/png');
  return { crop: url, bandTop, bandBottom, bandH: bandBottom - bandTop + 1, inkTop, inkBottom, inkH: inkBottom - inkTop + 1, above: inkTop - bandTop, below: bandBottom - inkBottom, width: canvas.width, height: canvas.height };
}, CHROME);
console.log(JSON.stringify(out));
await browser.close();
