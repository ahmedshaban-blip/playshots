// What the status-bar strip is actually painted with: renders a gradient capture
// and a flat one at 1080x1920 and prints every row from the screen's top edge
// down through the strip and into the capture, plus the fit decisions.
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
  const base = shots[0];
  const theme0 = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  const palette = paletteFor(theme0, null);
  const res = [];
  for (const kind of ['gradient', 'flat']) {
    const W = 1080, H = 2340;
    const sc = document.createElement('canvas');
    sc.width = W; sc.height = H;
    const c2 = sc.getContext('2d');
    if (kind === 'gradient') {
      const g = c2.createLinearGradient(0, 0, 0, 400);
      g.addColorStop(0, '#ff0000');
      g.addColorStop(1, '#0000ff');
      c2.fillStyle = g;
      c2.fillRect(0, 0, W, 400);
      c2.fillStyle = '#f9fafc';
      c2.fillRect(0, 400, W, H - 400);
    } else {
      c2.fillStyle = '#1f6feb';
      c2.fillRect(0, 0, W, H);
    }
    const img = new Image();
    img.src = sc.toDataURL('image/png');
    await img.decode();
    const profile = analyzeCapture(c2.getImageData(0, 0, W, H).data, W, H);
    const device = frameForShot(img);
    ensureImage(device.src);
    await new Promise((r) => setTimeout(r, 500));
    const frame = getImage(device.src);
    for (const chrome of ['auto', 'on']) {
      const canvas = renderToCanvas({ size, shot: base, theme: { ...theme0, chrome }, screen: img, background: null, icon: null, frame, device, palette, rtl: true });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const at = (x, y) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
      // the screen's top edge: first row where the bezel stops being the dark margin
      let top = -1;
      for (let y = 150; y < 700; y++) { const v = at(540, y); if (v[0] + v[1] + v[2] > 120) { top = y; break; } }
      const rows = [];
      for (let y = top; y < top + 26; y++) rows.push(`${y}:${at(540, y).join(',')}`);
      res.push({ kind, chrome, profile: { ownBar: profile.ownBar, contentTop: +profile.contentTop.toFixed(3), aspect: +profile.aspect.toFixed(3) }, top, rows });
    }
  }
  return res;
});
for (const r of out) {
  console.log(`== ${r.kind} chrome=${r.chrome} ownBar=${r.profile.ownBar} contentTop=${r.profile.contentTop} screenTop=${r.top}`);
  console.log('   ' + r.rows.join('  '));
}
await browser.close();
