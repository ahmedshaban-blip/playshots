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
await input.uploadFile('/tmp/light.png');
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: '/tmp/state-with-shot.png' });
const removed = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let n = 0;
  for (let guard = 0; guard < 12; guard++) {
    const btns = Array.from(document.querySelectorAll('button'));
    const del = btns.find((b) => /حذف|Delete|Remove/.test((b.getAttribute('aria-label') || '') + (b.getAttribute('title') || '')) && b.offsetParent);
    if (!del) break;
    del.click(); n++; await sleep(600);
  }
  return n;
});
console.log('deleted', removed);
await new Promise((r) => setTimeout(r, 2000));
await page.screenshot({ path: '/tmp/state-empty.png' });
const exportState = await page.evaluate(() => Array.from(document.querySelectorAll('footer button')).map((b) => ({ t: (b.textContent || '').trim(), disabled: b.disabled })));
console.log('export buttons', JSON.stringify(exportState));
const px = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(Math.round(c.width / 2), Math.round(c.height / 2), 1, 1).data;
  return [d[0], d[1], d[2], d[3]];
});
console.log('stage centre pixel', px);
await browser.close();
