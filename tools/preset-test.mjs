import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate(async () => {
  localStorage.clear();
  await new Promise((res) => { const r = indexedDB.deleteDatabase('playshots'); r.onsuccess = r.onerror = r.onblocked = () => res(null); });
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /جرّب بمثال|sample/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: '/tmp/preset-a.png', clip: { x: 400, y: 100, width: 600, height: 700 } });
await page.evaluate(() => {
  const tab = Array.from(document.querySelectorAll('.tab')).find((x) => (x.textContent || '').includes('الستايل'));
  tab?.click();
});
await new Promise((r) => setTimeout(r, 500));
const picked = await page.evaluate(() => {
  const preset = Array.from(document.querySelectorAll('.preset'))[1];
  preset?.click();
  return preset?.getAttribute('title') || 'clicked';
});
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: '/tmp/preset-b.png', clip: { x: 400, y: 100, width: 600, height: 700 } });
const state = await page.evaluate(() => JSON.parse(localStorage.getItem('playshots.theme.v1') || '{}'));
console.log('picked:', picked, 'source:', state.paletteSource, 'bg1:', state.bg1, 'accent:', state.accent);
await browser.close();
