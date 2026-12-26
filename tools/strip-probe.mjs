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
  await document.fonts.ready;
  const shots = await sampleShots();
  const base = shots[0];
  const theme = brandTheme(DEFAULT_THEME, loadSettings());
  const size = sizeByKey('phone');
  ensureImage(base.src);
  await new Promise((r) => setTimeout(r, 1200));
  const wc = document.createElement('canvas');
  wc.width = 1080; wc.height = 2340;
  const wctx = wc.getContext('2d');
  wctx.fillStyle = '#f9fafc';
  wctx.fillRect(0, 0, 1080, 2340);
  // an app's own status bar: a grey gradient in the top rows, like his capture
  const gg = wctx.createLinearGradient(0, 0, 0, 96);
  gg.addColorStop(0, 'rgb(227,228,230)');
  gg.addColorStop(0.5, 'rgb(206,207,209)');
  gg.addColorStop(1, 'rgb(226,227,229)');
  wctx.fillStyle = gg;
  wctx.fillRect(0, 0, 1080, 96);
  const white = new Image();
  white.src = wc.toDataURL('image/png');
  await white.decode();
  const screen = white;
  const device = frameForShot(getImage(base.src) || screen);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 600));
  const res = {};
  for (const mode of ['withFrame', 'noFrame']) {
    const canvas = renderToCanvas({ size, shot: base, theme: { ...theme, chrome: 'on' }, screen, background: null, icon: null, frame: mode === 'withFrame' ? getImage(device.src) : null, device, palette: paletteFor(theme, null), rtl: true });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const at = (x, y) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const rows = [];
    for (let y = 430; y <= 486; y += 2) rows.push(`${y}:${at(330, y).join(',')}`);
    res[mode] = rows;
  }
  return res;
});
for (const k of Object.keys(out)) {
  console.log('==', k);
  console.log('  ' + out[k].join('  '));
}
await browser.close();
