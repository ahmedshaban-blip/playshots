// Renders captures SHORT enough that a status band is reserved, one colour mode
// at a time, and reports every isolated darker row plus the values across the
// band/capture join. Acceptance: no isolated row, and the rows across the join
// all read the same value for white, black and gradient captures.
import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'http://127.0.0.1:5174/';
const MODES = (process.env.MODES || 'white,black,gradient,red').split(',');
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
  const { compose } = await import('/src/render/canvas/compose.ts');

  const W = 1080, H = 1728; // shorter than the screen box, so a band is reserved
  const shots = await sampleShots();
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  const palette = paletteFor(theme, null);
  const results = [];
  for (const mode of modes) {
    const src = document.createElement('canvas');
    src.width = W; src.height = H;
    const sc = src.getContext('2d');
    if (mode === 'gradient') {
      const g = sc.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#ff0000');
      g.addColorStop(1, '#0000ff');
      sc.fillStyle = g;
    } else {
      sc.fillStyle = mode === 'black' ? '#0a0a0a' : '#f9fafc';
    }
    sc.fillRect(0, 0, W, H);
    if (mode === 'red') { sc.fillStyle = '#ff0000'; sc.fillRect(0, 0, W, 120); }
    const img = new Image();
    img.src = src.toDataURL('image/png');
    await img.decode();
    const device = frameForShot(img);
    const canvas = document.createElement('canvas');
    canvas.width = size.w; canvas.height = size.h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    compose(ctx, { size, shot: shots[0], theme, screen: img, background: null, icon: null, frame: null, device, palette, rtl: true });
    const px = ctx.getImageData(0, 0, size.w, size.h).data;
    const at = (x, y) => { const i = (y * size.w + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const rows = [];
    for (let y = 100; y < 1000; y++) {
      const v = at(540, y)[0];
      const a = at(540, y - 1)[0], b = at(540, y + 1)[0];
      if (Math.abs(a - v) > 5 && Math.abs(b - v) > 5) rows.push({ y, v, above: a, below: b, rgb: at(540, y) });
    }
    const join = rows.length ? rows[0].y : 434;
    const win = [];
    for (let y = join - 3; y <= join + 3; y++) win.push([y, at(540, y), at(300, y)]);
    results.push({ mode, rows, win });
  }
  return results;
}, MODES);
for (const r of out) {
  console.log(`== ${r.mode}`);
  console.log('  isolated rows:', JSON.stringify(r.rows));
  console.log('  across join:', r.win.map(([y, a, b]) => `${y}:${a.join(',')}/${b.join(',')}`).join('  '));
}
await browser.close();
