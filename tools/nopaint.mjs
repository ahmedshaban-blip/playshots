import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const client = await page.target().createCDPSession();
await client.send('Network.enable');
await client.send('Network.setCacheDisabled', { cacheDisabled: true });
await page.goto(`http://localhost:4173/?v=${Date.now()}`, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
const input = await page.$('input[type=file]');
await input.uploadFile('/tmp/band.png');
// no clicks, no pointer events at all from here on
await new Promise((r) => setTimeout(r, 3000));
const px = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(Math.round(c.width / 2), Math.round(c.height / 2), 1, 1).data;
  return [d[0], d[1], d[2]];
});
console.log('centre pixel', px);
await page.screenshot({ path: '/tmp/nopaint.png' });
await browser.close();
