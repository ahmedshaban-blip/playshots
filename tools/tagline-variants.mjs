// Renders three tagline treatments on a real export of the sample project, crops
// the lockup, labels each variant and writes one image for the user to choose from.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const URL = process.env.APP || 'http://127.0.0.1:5174/';
const VARIANTS = [
  { key: 'A', title: 'A - same ink, same weight as the name', weight: 700, color: null },
  { key: 'B', title: 'B - same ink, 600, 92% over the background', weight: 600, color: 'mix92' },
  { key: 'C', title: 'C - same ink, 600, 78% over the background', weight: 600, color: 'mix78' },
];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2500));

const dataUrl = await page.evaluate(async (variants) => {
  const { sizeByKey } = await import('/src/domain/model/sizes.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const { brandTheme } = await import('/src/domain/rules/brand.ts');
  const { loadSettings } = await import('/src/data/storage/settings.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const { renderToCanvas } = await import('/src/render/canvas/compose.ts');
  const { mix } = await import('/src/render/canvas/draw-waves.ts');
  await document.fonts.ready;
  const shots = await sampleShots();
  const base = shots[0];
  const settings = loadSettings();
  const theme = brandTheme(DEFAULT_THEME, settings);
  ensureImage(base.src);
  await new Promise((r) => setTimeout(r, 1200));
  const screen = getImage(base.src);
  const device = frameForShot(screen);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 600));
  const frame = getImage(device.src);
  const palette = paletteFor(theme, null);
  const size = sizeByKey('phone');
  const bg = theme.bg1 || '#ffffff';
  // The colour the app name is actually drawn with: compose re-derives the ink
  // for a drawn background, so palette.ink is not it. Sample the name's pixels.
  const probe = renderToCanvas({ size, shot: base, theme: { ...theme, tagline: '' }, screen, background: null, icon: null, frame, device, palette, rtl: true });
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  const nameBand = pctx.getImageData(0, Math.round(size.h * 0.145), size.w, Math.round(size.h * 0.05)).data;
  let darkest = [255, 255, 255];
  for (let i = 0; i < nameBand.length; i += 4) {
    const sum = nameBand[i] + nameBand[i + 1] + nameBand[i + 2];
    if (sum < darkest[0] + darkest[1] + darkest[2]) darkest = [nameBand[i], nameBand[i + 1], nameBand[i + 2]];
  }
  const bgPx = pctx.getImageData(size.w - 8, Math.round(size.h * 0.19), 1, 1).data;
  const bgHex = '#' + [bgPx[0], bgPx[1], bgPx[2]].map((n) => n.toString(16).padStart(2, '0')).join('');
  const out = [];
  for (const v of variants) {
    const hex = (n) => n.toString(16).padStart(2, '0');
    const ink = `#${hex(darkest[0])}${hex(darkest[1])}${hex(darkest[2])}`;
    let color = ink;
    if (v.color === 'mix92') color = mix(ink, bgHex, 0.08);
    if (v.color === 'mix78') color = mix(ink, bgHex, 0.22);
    const t = { ...theme, tagline: 'أخبارك في مكان واحد', taglineWeight: v.weight, taglineColor: color };
    const canvas = renderToCanvas({ size, shot: base, theme: t, screen, background: null, icon: null, frame, device, palette, rtl: true });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    // the lockup's crop: the top-left block where the icon, name and tagline live
    const crop = document.createElement('canvas');
    crop.width = 1080; crop.height = 430;
    crop.getContext('2d').drawImage(canvas, 0, 0, 1080, 430, 0, 0, 1080, 430);
    out.push({ key: v.key, title: v.title, weight: v.weight, color, crop: crop.toDataURL('image/png') });
  }
  return { out, ink: `rgb(${darkest[0]}, ${darkest[1]}, ${darkest[2]})`, bg: bgHex };
}, VARIANTS);

// stitch: one column, three labelled rows, 2x for reading
const stitched = await page.evaluate(async (payload) => {
  const imgs = await Promise.all(payload.out.map((v) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = v.crop; })));
  const W = 1080 * 2;
  const rowH = 430 * 2;
  const labelH = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = (rowH + labelH) * imgs.length + 20;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  imgs.forEach((img, i) => {
    const y = i * (rowH + labelH) + 10;
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(payload.out[i].title, 24, y + 14);
    ctx.drawImage(img, 0, y + labelH, W, rowH);
  });
  return canvas.toDataURL('image/png');
}, dataUrl);

fs.writeFileSync('/downloads/tagline-variants.png', Buffer.from(stitched.split(',')[1], 'base64'));
const summary = dataUrl.out.map((v) => `${v.key}: weight ${v.weight}, colour ${v.color}`);
console.log(JSON.stringify({ ink: dataUrl.ink, bg: dataUrl.bg, summary }));
await browser.close();
