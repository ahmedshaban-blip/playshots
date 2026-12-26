import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
const dl = '/tmp/dl3';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate((iconData) => {
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ provider: 'none', geminiKey: '', geminiModel: 'x', geminiSize: '2K', openaiKey: '', openaiModel: '', compatBaseUrl: '', compatModel: '', compatKey: '', compatSize: '', cfAccountId: '', cfToken: '', cfModel: '', proxyUrl: '', emptyBg: true, promptExtra: '', appName: 'RSS Reader', tagline: 'Every feed, one quiet surface', icon: iconData, textModel: 'gemini-2.5-flash', copyLang: 'en' }));
}, icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('جرّب بمثال'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 3500));
const filled = await page.evaluate(() => {
  const input = document.querySelector('input[placeholder]');
  const all = Array.from(document.querySelectorAll('input.input, input'));
  const cap = all.find((i) => i.value && /[\u0600-\u06FF]/.test(i.value));
  if (!cap) return 'no arabic caption input found';
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(cap, 'Latest stories, beautifully organized');
  cap.dispatchEvent(new Event('input', { bubbles: true }));
  return 'caption replaced';
});
console.log(filled);
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: '/tmp/ui-en.png' });
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 6000));
console.log(fs.readdirSync(dl));
await browser.close();
