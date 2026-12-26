import puppeteer from 'puppeteer-core';
const ICON = '/downloads/1000315340-cf086017-5f231c5c.jpg';
const OUT = process.env.OUT || '/downloads/icon-colours.png';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 1000, deviceScaleFactor: 2 });
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز'));
  if (s) s.click();
});
await new Promise((r) => setTimeout(r, 2600));
// open settings through the top bar button, then upload the icon into its input
const opened = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'الإعدادات');
  if (b) b.click();
  return Boolean(b);
});
await new Promise((r) => setTimeout(r, 900));
const inputs = await page.$$('input[type=file]');
console.log('settings opened:', opened, 'file inputs:', inputs.length);
for (const i of inputs) { try { await i.uploadFile(ICON); } catch { /* not a file input */ } }
await new Promise((r) => setTimeout(r, 1500));
console.log('icon saved:', await page.evaluate(() => {
  const j = JSON.parse(localStorage.getItem('playshots.settings.v1') ?? '{}');
  return (j.icon || '').length;
}));
await page.evaluate(() => {
  const close = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'close');
  if (close) close.click();
});
await new Promise((r) => setTimeout(r, 800));
await page.evaluate(() => {
  const tab = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'الستايل');
  if (tab) tab.click();
});
await new Promise((r) => setTimeout(r, 2200));
await page.screenshot({ path: OUT, fullPage: false });
const info = await page.evaluate(async () => {
  const mod = await import('/src/render/palette.ts');
  const raw = JSON.parse(localStorage.getItem('playshots.settings.v1') ?? '{}');
  const img = new Image();
  img.src = raw.icon;
  await img.decode();
  const p = mod.paletteFromImage(img);
  const hex = (c) => mod.toHex(c);
  const lum = (c) => mod.luminanceOf(c);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return ((x + 0.05) / (y + 0.05)).toFixed(2); };
  return { primary: hex(p.primary), soft: hex(p.primarySoft), pastel: hex(p.pastel), accent: p.accent ? hex(p.accent) : null, inkOnPastel: ratio(p.ink, p.pastel), inkOnSoft: ratio(p.ink, p.primarySoft), whiteOnPrimary: ratio('#ffffff', p.primary) };
});
console.log(JSON.stringify(info));
await browser.close();
