// Real composition (frame asset drawn, as in an export): renders white, black and
// gradient captures and reports every row inside the screen that is darker than
// both its neighbours, plus the values across the band/capture join.
import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'http://127.0.0.1:5174/';
const MODES = (process.env.MODES || 'white,black,gradient').split(',');
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2000));

const out = await page.evaluate(async (modes) => {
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
  const base = shots[0];
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  const palette = paletteFor(theme, null);
  const res = [];
  for (const mode of modes) {
    for (const H of [2340, 1728]) {
      const W = 1080;
      const sc = document.createElement('canvas');
      sc.width = W; sc.height = H;
      const c2 = sc.getContext('2d');
      if (mode === 'gradient') {
        const g = c2.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#ff0000'); g.addColorStop(1, '#0000ff');
        c2.fillStyle = g;
      } else {
        c2.fillStyle = mode === 'black' ? '#0a0a0a' : '#f9fafc';
      }
      c2.fillRect(0, 0, W, H);
      const img = new Image();
      img.src = sc.toDataURL('image/png');
      await img.decode();
      const device = frameForShot(img);
      ensureImage(device.src);
      await new Promise((r) => setTimeout(r, 600));
      const frame = getImage(device.src);
      const canvas = renderToCanvas({ size, shot: base, theme, screen: img, background: null, icon: null, frame, device, palette, rtl: true });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const at = (x, y) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
      // screen interior: the light/dark region between the bezel edges
      let top = -1, bot = -1;
      for (let y = 100; y < canvas.height - 100; y++) {
        const v = at(540, y);
        const bright = v[0] > 60 || mode === 'black';
        if (bright && top < 0) top = y;
        if (bright) bot = y;
      }
      const rows = [];
      for (let y = top + 3; y < bot - 3; y++) {
        const v = at(540, y)[0];
        const a = at(540, y - 1)[0], b = at(540, y + 1)[0];
        if (Math.abs(a - v) > 4 && Math.abs(b - v) > 4) rows.push({ y, v, a, b, rgb: at(540, y) });
      }
      res.push({ mode, H, top, bot, rows: rows.slice(0, 6), joinRows: rows.length ? rows[0] : null });
    }
  }
  return res;
}, MODES);
console.log(JSON.stringify(out, null, 1));
await browser.close();
