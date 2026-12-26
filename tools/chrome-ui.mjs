import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const cap = process.argv[2] || '/tmp/nobar.png';
const tag = process.argv[3] || 'nobar';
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
await input.uploadFile(cap);
await new Promise((r) => setTimeout(r, 2500));
const shot = async (name) => {
  const dl = '/tmp/dl-ui'; fs.rmSync(dl, { recursive: true, force: true }); fs.mkdirSync(dl, { recursive: true });
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
    b?.click();
  });
  await new Promise((r) => setTimeout(r, 5000));
  const f = `${dl}/phone-1080x1920.png`;
  if (fs.existsSync(f)) { fs.copyFileSync(f, `/tmp/ui-${tag}-${name}.png`); console.log('saved', name); } else console.log('MISSING', name);
};
// find the chrome select in the UI and drive it like a user
const opened = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const btns = Array.from(document.querySelectorAll('button'));
  const tab = btns.find((x) => /ستايل|Style|المظهر/.test((x.textContent || '') + (x.getAttribute('title') || '')));
  tab?.click(); await sleep(700);
  return { tab: !!tab, selects: document.querySelectorAll('select').length,
           options: Array.from(document.querySelectorAll('select option')).map((o) => o.value) };
});
console.log('opened', JSON.stringify(opened));
for (const v of ['auto', 'on', 'off']) {
  const ok = await page.evaluate((val) => {
    const sels = Array.from(document.querySelectorAll('select.select'));
    const s = sels.find((x) => Array.from(x.options).some((o) => o.value === 'on') && Array.from(x.options).some((o) => o.value === 'off'));
    if (!s) return false;
    s.value = val;
    s.dispatchEvent(new Event('change', { bubbles: true }));
    return s.value;
  }, v);
  console.log('set', v, '->', ok);
  await new Promise((r) => setTimeout(r, 1800));
  await page.screenshot({ path: `/tmp/preview-${tag}-${v}.png` });
  await shot('ui-' + v);
}
await browser.close();
