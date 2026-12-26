import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
const dl = '/tmp/dl3';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate((iconData) => {
  const s = JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}');
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ ...s, appName: 'Quvlox Reader', tagline: 'أخبارك في مكان واحد', icon: iconData }));
}, icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('جرّب بمثال'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 3500));

async function setScale(pct) {
  return page.evaluate((value) => {
    const ranges = Array.from(document.querySelectorAll('input[type=range]'));
    const el = ranges.find((r) => /حجم الموبايل|Phone size/.test(r.closest('label,div')?.textContent || ''));
    if (!el) return { ok: false, labels: ranges.map((r) => (r.closest('label,div')?.textContent || '').slice(0, 30)) };
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, String(value));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, value: el.value };
  }, pct);
}

const runs = [
  ['default', null],
  ['w45', 83],
  ['w60', 111],
];
for (const [tag, pct] of runs) {
  if (pct !== null) {
    const res = await setScale(pct);
    console.log(tag, JSON.stringify(res));
    await new Promise((r) => setTimeout(r, 1500));
  }
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
    b?.click();
  });
  await new Promise((r) => setTimeout(r, 7000));
  const f = `${dl}/phone-1080x1920.png`;
  if (fs.existsSync(f)) {
    fs.copyFileSync(f, `/tmp/var-${tag}.png`);
    fs.rmSync(f);
    console.log('saved', tag);
  } else {
    console.log('missing', tag, fs.readdirSync(dl));
  }
}
await page.screenshot({ path: '/tmp/variants-ui.png' });
await browser.close();
