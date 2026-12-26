import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 800));
const out = await page.evaluate(() => {
  const bar = document.querySelector('.stage-toolbar');
  return Array.from(bar.children).map((c) => ({ cls: c.className, w: Math.round(c.getBoundingClientRect().width) }));
});
console.log(JSON.stringify(out));
await browser.close();
