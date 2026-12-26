import puppeteer from 'puppeteer-core';

const URL = process.env.APP_URL || 'http://localhost:5174/';
const OUT = process.env.OUT || '/downloads/preview-modal.png';
const W = Number(process.env.W || 1440);
const H = Number(process.env.H || 900);

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);

// sample set, then the preview
const clickByText = async (text) => page.evaluate((t) => {
  const el = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().includes(t));
  if (el) el.click();
  return Boolean(el);
}, text);
console.log('sample:', await clickByText('جرّب بمثال جاهز'));
await new Promise((r) => setTimeout(r, 2500));
console.log('preview:', await clickByText('معاينة المتجر'));
await new Promise((r) => setTimeout(r, 3500));
await page.screenshot({ path: OUT, fullPage: false });
console.log('errors:', errors.slice(0, 6).join(' | ') || 'none');
await browser.close();
