import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز'));
  if (s) s.click();
});
await new Promise((r) => setTimeout(r, 3500));
const out = await page.evaluate(async () => {
  const { renderToCanvas } = await import('/src/render/canvas/compose.ts');
  const { SIZES } = await import('/src/domain/model/sizes.ts');
  const { loadImage } = await import('/src/data/image/generate.ts');
  const { DEVICE_FRAMES, frameForShot } = await import('/src/render/canvas/frames.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { loadSettings, loadTheme } = await import('/src/data/storage/settings.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  const log = window.__copy || [];
  // pull the first shot out of the running app's project store
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const shots = await sampleShots();
  const shot = shots[0] || null;
  if (!shot) return { error: 'no sample shot' };
  const theme = loadTheme(DEFAULT_THEME);
  const screen = await loadImage(shot.src);
  const device = frameForShot(screen);
  const frame = await loadImage((DEVICE_FRAMES.find((f) => f.id === device.id) || DEVICE_FRAMES[0]).src);
  const canvas = renderToCanvas({ size: SIZES[0], shot, theme, screen, background: null, icon: null, frame, device, palette: paletteFor(theme, null) });
  const ctx = canvas.getContext('2d');
  const d = ctx.getImageData(0, 0, canvas.width, 260).data;
  const full = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const luma = (x, y) => { const i = (y * canvas.width + x) * 4; return (full[i] + full[i + 1] + full[i + 2]) / 3; };
  // a seam is a row whose step is the same across the whole screen width
  const uniform = [];
  for (let y = 60; y < 400; y++) {
    let sum = 0, max = 0, n = 0;
    for (let x = 340; x < 740; x += 2) {
      const d = luma(x, y) - luma(x, y - 1);
      sum += d; max = Math.max(max, Math.abs(d)); n++;
    }
    const mean = sum / n;
    if (Math.abs(mean) >= 1 && max < Math.abs(mean) * 3) uniform.push({ y, mean: Math.round(mean * 10) / 10, max: Math.round(max * 10) / 10 });
  }
  const px = (x, y) => { const i = (y * canvas.width + x) * 4; return `${full[i]},${full[i+1]},${full[i+2]}`; };
  const col = [];
  for (let y = 150; y < 185; y++) col.push(`${y}:${px(420, y)}`);
  return { uniform, col };
  return { uniform, col };
});
console.log('uniform steps:', out.uniform.slice(0, 14).map((u) => `${u.y}: mean ${u.mean} max ${u.max}`).join(' | '));
console.log('column x=420:', out.col.join(' '));
await browser.close();
