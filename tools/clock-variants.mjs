import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 900 });
await page.setContent(`<html><body style="margin:0;background:#fff"><canvas id="c" width="1300" height="560"></canvas></body></html>`);
await page.evaluate(() => {
  const c = document.getElementById('c');
  const ctx = c.getContext('2d');
  const base = 23; // px, the clock's size in a 1080-wide export
  const rows = [
    { tag: 'CURRENT  17pt  weight 600', size: base, weight: 600 },
    { tag: 'A  same size, lighter (500)', size: base, weight: 500 },
    { tag: 'B  6% smaller, same weight (600)', size: base * 0.94, weight: 600 },
    { tag: 'C  6% smaller, lighter (500)', size: base * 0.94, weight: 500 },
  ];
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.textBaseline = 'middle';
  rows.forEach((r, i) => {
    const y = 80 + i * 130;
    ctx.fillStyle = '#8a8f98';
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillText(r.tag, 30, y - 45);
    ctx.fillStyle = '#0b1220';
    ctx.font = `${r.weight} ${r.size}px system-ui, -apple-system, sans-serif`;
    ctx.fillText('9:41', 30, y);
    const w = ctx.measureText('9:41').width;
    ctx.font = `${r.weight} ${Math.max(7, r.size * 0.62)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText('AM', 30 + w + r.size * 0.13, y + r.size * 0.02);
    ctx.strokeStyle = '#e6e8ec'; ctx.beginPath(); ctx.moveTo(30, y + 55); ctx.lineTo(1270, y + 55); ctx.stroke();
  });
});
const el = await page.$('#c');
await el.screenshot({ path: '/downloads/clock-variants.png' });
await browser.close();
console.log('done');
