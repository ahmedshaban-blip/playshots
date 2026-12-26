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

  // a near-white app screen with a faint vertical gradient, like a real light UI
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 2340;
  const g = c.getContext('2d');
  for (let y = 0; y < 2340; y++) {
    const v = 250 + Math.round((y / 2340) * 5);
    g.fillStyle = `rgb(${v},${v},${v + 1})`;
    g.fillRect(0, y, 1080, 1);
  }
  g.fillStyle = '#e8eef0'; g.fillRect(80, 500, 920, 300);
  const screen = new Image();
  screen.src = c.toDataURL();
  await screen.decode();

  const shot = { id: 'a', src: screen.src, caption: 'كل أخبارك في مكان واحد', accent: 'أخبارك', badge: 'من أهم التطبيقات', pills: [], tilt: 0, phoneScale: 1, offsetX: 0, offsetY: 0 };
  const theme = { ...DEFAULT_THEME };
  const device = frameForShot(screen);
  const frame = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = (DEVICE_FRAMES.find((f) => f.id === device.id) || DEVICE_FRAMES[0]).src; });
  const canvas = renderToCanvas({ size: SIZES[0], shot, theme, screen, background: null, icon: null, frame, device, palette: paletteFor(theme, null) });
  const ctx = canvas.getContext('2d');
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const luma = (x, y) => { const i = (y * canvas.width + x) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 3; };
  const steps = [];
  for (let y = 60; y < 420; y++) {
    let sum = 0, max = 0, n = 0;
    for (let x = 360; x < 720; x += 2) { const dd = luma(x, y) - luma(x, y - 1); sum += dd; max = Math.max(max, Math.abs(dd)); n++; }
    const mean = sum / n;
    if (Math.abs(mean) >= 0.8 && max < Math.abs(mean) * 2.5) steps.push(`${y}: ${Math.round(mean * 10) / 10} (max ${Math.round(max * 10) / 10})`);
  }
  const col = [];
  for (let y = 150; y < 180; y++) { const i = (y * canvas.width + 540) * 4; col.push(`${y}:${d[i]},${d[i+1]},${d[i+2]}`); }
  return { steps: steps.slice(0, 8), col };
});
console.log('uniform steps:', out.steps.join(' | '));
console.log('column x=540:', out.col.join(' '));
await browser.close();
