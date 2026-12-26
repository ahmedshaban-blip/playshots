import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
const out = await page.evaluate(async () => {
  const { renderToCanvas } = await import('/src/render/canvas/compose.ts');
  const { SIZES } = await import('/src/domain/model/sizes.ts');
  const { DEVICE_FRAMES, frameForShot } = await import('/src/render/canvas/frames.ts');
  const { paletteFor } = await import('/src/render/palette.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  // a real light app screen: white, with the faint per-pixel noise a screenshot has
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 2340;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1080, 2340);
  const img = g.getImageData(0, 0, 1080, 2340);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() * 7) | 0;      // 0..6 levels of noise, like a JPEG
    img.data[i] -= n; img.data[i + 1] -= n; img.data[i + 2] -= n;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = '#eef2f4'; g.fillRect(90, 600, 900, 260);
  const screen = new Image();
  screen.src = c.toDataURL('image/png');
  await screen.decode();
  const shot = { id: 'a', src: screen.src, caption: 'كل أخبارك في مكان واحد', accent: 'أخبارك', badge: 'من أهم التطبيقات', pills: [], tilt: 0, phoneScale: 1, offsetX: 0, offsetY: 0 };
  const theme = { ...DEFAULT_THEME };
  const device = frameForShot(screen);
  const frame = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = (DEVICE_FRAMES.find((f) => f.id === device.id) || DEVICE_FRAMES[0]).src; });
  const canvas = renderToCanvas({ size: SIZES[0], shot, theme, screen, background: null, icon: null, frame, device, palette: paletteFor(theme, null) });
  const ctx = canvas.getContext('2d');
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const lum = (x, y) => { const i = (y * canvas.width + x) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 3; };
  const steps = [];
  for (let y = 100; y < 260; y++) {
    let sum = 0, max = 0, n = 0;
    for (let x = 380; x < 700; x += 2) { const dd = lum(x, y) - lum(x, y - 1); sum += dd; max = Math.max(max, Math.abs(dd)); n++; }
    const mean = sum / n;
    if (Math.abs(mean) >= 0.6) steps.push({ y, mean: Math.round(mean * 100) / 100, max: Math.round(max * 100) / 100 });
  }
  const band = steps.filter((s) => s.max < 6).slice(0, 6);
  return { worst: steps.sort((a, b) => Math.abs(b.mean) - Math.abs(a.mean)).slice(0, 5), uniform: band };
});
console.log('worst steps:', JSON.stringify(out.worst));
console.log('uniform (seam-like):', JSON.stringify(out.uniform));
await browser.close();
