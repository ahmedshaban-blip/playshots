import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'http://localhost:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => console.log('page:', m.text()));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await page.evaluate(() => document.fonts.ready);

const rows = await page.evaluate(async () => {
  const { compose } = await import('/src/render/canvas/compose.ts');
  const { geometry } = await import('/src/domain/rules/layout.ts');
  const { SIZES } = await import('/src/domain/model/sizes.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const { brandTheme } = await import('/src/domain/rules/brand.ts');
  const { loadSettings } = await import('/src/data/storage/settings.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');

  console.log('shots: loading');
  const shots = await sampleShots();
  console.log('shots: done', shots.length);
  const shot = shots[0];
  await ensureImage(shot.src);
  await ensureImage(shot.bg);
  const settings = loadSettings();
  const theme = brandTheme(DEFAULT_THEME, settings);
  await ensureImage(settings.icon);
  const icon = getImage(settings.icon);
  const palette = paletteFor(theme, icon);
  const screen = getImage(shot.src);
  const background = getImage(shot.bg);
  const device = frameForShot(screen);

  const out = [];
  for (const size of SIZES.filter((s) => ['phone', 'tab7', 'tab10'].includes(s.key))) {
    const canvas = document.createElement('canvas');
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext('2d');
    const frame = device ? getImage(device.src) : null;
    const log = (window.__copy = []);
    console.log('composing', size.key);
    compose(ctx, { size, shot, theme, screen, background, icon, frame, device, palette, rtl: true });
    const rec = log[log.length - 1];
    const geo = geometry(size, shot, theme, true);
    const aspect = device?.aspect ?? 2.086;
    const phoneTop = rec.frame ? rec.frame.top : Math.round(geo.phone.cy - (geo.phone.w * aspect) / 2);
    const brandBottom = Math.round(rec.brand.bottom);
    out.push({
      size: size.key,
      canvas: [size.w, size.h],
      brandTop: Math.round(rec.brand.top),
      brandBottom,
      phoneTop,
      gap: phoneTop - brandBottom,
      gapPctOfW: Math.round(((phoneTop - brandBottom) / size.w) * 1000) / 10,
      frameH: rec.frame ? rec.frame.height : Math.round(geo.phone.w * aspect),
      frameW: rec.frame ? rec.frame.width : Math.round(geo.phone.w),
      frameBottom: rec.frame ? rec.frame.top + rec.frame.height : null,
      padX: geo.padX,
      topMargin: geo.padX,
      copyCeiling: rec.ceiling,
      headline: rec.size,
    });
  }
  return out;
});
for (const r of rows) console.log(JSON.stringify(r));
await browser.close();
