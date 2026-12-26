import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

const URL = process.env.APP_URL || 'http://localhost:5174/';
const OUT = process.env.OUT || '/downloads/clock-size.png';

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);

const result = await page.evaluate(async () => {
  const mod = await import('/src/render/canvas/draw-status-bar.ts');
  const W = 1080;
  const BAND = 108;
  const variants = [
    { label: 'LIVE 500 clock x1.00', weight: 500, clockScale: 1 },
    { label: '600 clock x1.00', weight: 600, clockScale: 1 },
    { label: '600 clock x0.90', weight: 600, clockScale: 0.9 },
    { label: '600 clock x0.82', weight: 600, clockScale: 0.82 },
    { label: '600 clock x0.75', weight: 600, clockScale: 0.75 },
  ];
  const rows = [];
  for (const v of variants) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = BAND;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f7f7f9';
    ctx.fillRect(0, 0, W, BAND);
    mod.paintStatusBar(ctx, { x: 0, y: 0, w: W, h: BAND, ink: '#0b1220', font: '"Plus Jakarta Sans"', weight: v.weight, clockScale: v.clockScale });
    const data = ctx.getImageData(0, 0, W, BAND).data;
    const bbox = (x0, x1) => {
      let top = -1, bot = -1;
      for (let y = 0; y < BAND; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 4;
          if (data[i] < 120) { if (top < 0) top = y; bot = y; break; }
        }
      }
      return { top, bot, h: bot < 0 ? 0 : bot - top + 1 };
    };
    const clock = bbox(0, 340);
    // the battery body only: the rightmost glyph, excluding the wifi arcs
    const battery = bbox(W - Math.round(W * 0.1) - 46, W);
    rows.push({ ...v, clockH: clock.h, iconsH: battery.h, ratio: +(clock.h / battery.h).toFixed(2), url: c.toDataURL('image/png') });
  }
  return rows;
});
await browser.close();

// stack the crops with labels
const html = `<!doctype html><body style="margin:0;background:#fff;font:13px sans-serif">${result
  .map((r) => `<div style="padding:6px 10px 0"><b>${r.label}</b> — clock ${r.clockH}px · battery ${r.iconsH}px · ratio ${r.ratio}</div><img src="${r.url}" style="width:1080px;display:block;margin:0 10px 10px;border:1px solid #ddd">`)
  .join('')}</body>`;
const b2 = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p2 = await b2.newPage();
await p2.setViewport({ width: 1100, height: 400 });
await p2.setContent(html, { waitUntil: 'load' });
await p2.screenshot({ path: OUT, fullPage: true });
await b2.close();
console.log(result.map((r) => `${r.label}: clock ${r.clockH} icons ${r.iconsH} ratio ${r.ratio}`).join('\n'));
