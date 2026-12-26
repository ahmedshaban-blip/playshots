import puppeteer from 'puppeteer-core';
const URL = process.env.APP_URL || 'http://localhost:5174/';
const OUT = process.env.OUT || '/downloads/clock-live-3x.png';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
const shot = await page.evaluate(async () => {
  const mod = await import('/src/render/canvas/draw-status-bar.ts');
  const W = 1080, BAND = 108;
  const c = document.createElement('canvas');
  c.width = W; c.height = BAND;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f7f9'; ctx.fillRect(0, 0, W, BAND);
  mod.paintStatusBar(ctx, { x: 0, y: 0, w: W, h: BAND, ink: '#0b1220', font: '"Plus Jakarta Sans"' });
  // two real 3x crops: the clock and the cluster, side by side at native size
  const crop = (x0, x1) => {
    const t = document.createElement('canvas');
    t.width = (x1 - x0) * 3; t.height = BAND * 3;
    const g = t.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(c, x0, 0, x1 - x0, BAND, 0, 0, t.width, t.height);
    return t.toDataURL('image/png');
  };
  const big = document.createElement('canvas');
  big.width = 1; big.height = 1;
  // measure ink heights of the digits and of the battery body
  const d = ctx.getImageData(0, 0, W, BAND).data;
  const bbox = (x0, x1) => { let top = -1, bot = -1; for (let y = 0; y < BAND; y++) for (let x = x0; x < x1; x++) { if (d[(y * W + x) * 4] < 120) { if (top < 0) top = y; bot = y; break; } } return bot < 0 ? 0 : bot - top + 1; };
  return { left: crop(40, 470), right: crop(700, 1080), clock: bbox(0, 340), battery: bbox(W - 146, W) };
});
await browser.close();
const b2 = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p2 = await b2.newPage();
await p2.setViewport({ width: 1320, height: 720 });
await p2.setContent(`<body style="margin:0;background:#fff;font:13px sans-serif"><div style="padding:8px 10px"><b>LIVE bar at 3x — 600 at 1.00 — clock ${shot.clock}px · battery ${shot.battery}px · ratio ${(shot.clock / shot.battery).toFixed(2)}</b></div><img src="${shot.left}" style="display:block;margin:0 10px 10px"><img src="${shot.right}" style="display:block;margin:0 10px"></body>`, { waitUntil: 'load' });
await p2.screenshot({ path: OUT, fullPage: true });
await b2.close();
console.log(`clock ${shot.clock} battery ${shot.battery} ratio ${(shot.clock / shot.battery).toFixed(2)}`);
