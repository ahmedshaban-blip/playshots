import puppeteer from 'puppeteer-core';
const W = Number(process.env.W || 390);
const H = Number(process.env.H || 844);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز'));
  if (s) s.click();
});
await new Promise((r) => setTimeout(r, 4000));
const canvas = await page.$('.stage-canvas');
await canvas.screenshot({ path: process.env.OUT || '/downloads/stage-canvas.png' });
const info = await page.evaluate(() => {
  const c = document.querySelector('.stage-canvas');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const luma = (x, y) => { const i = (y * c.width + x) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 3; };
  const out = [];
  for (let y = 2; y < c.height; y++) {
    let sum = 0, max = 0, n = 0;
    for (let x = Math.round(c.width * 0.35); x < Math.round(c.width * 0.65); x += 2) {
      const dd = luma(x, y) - luma(x, y - 1);
      sum += dd; max = Math.max(max, Math.abs(dd)); n++;
    }
    const mean = sum / n;
    if (Math.abs(mean) >= 1.2 && max < Math.abs(mean) * 3) out.push({ y, mean: Math.round(mean * 10) / 10, max: Math.round(max * 10) / 10 });
  }
  return { size: [c.width, c.height], uniform: out.slice(0, 12) };
});
console.log(JSON.stringify(info));
await browser.close();
