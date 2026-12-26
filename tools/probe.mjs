import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate((i) => localStorage.setItem('playshots.settings.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}'), icon: i })), icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1500));
const info = await page.evaluate(async () => {
  const raw = JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}');
  const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res('error'); im.src = src; });
  const dims = raw.icon ? await load(raw.icon) : 'no icon in storage';
  return { len: (raw.icon || '').length, dims, head: (raw.icon || '').slice(0, 30) };
});
console.log(JSON.stringify(info));
await browser.close();
