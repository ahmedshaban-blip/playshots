import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CAPS = (process.env.CAPS || '').split(',').filter(Boolean);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [tag, theme] of [['on-gap0', { chrome: 'on', screenInset: 0 }], ['on-gap3', { chrome: 'on', screenInset: 0.03 }]]) {
  const dl = `/tmp/real-${tag}`;
  fs.rmSync(dl, { recursive: true, force: true }); fs.mkdirSync(dl, { recursive: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  const client = await page.target().createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await page.goto(`http://localhost:4173/?v=${Date.now()}`, { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1200));
  const input = await page.$('input[type=file]');
  await input.uploadFile(...CAPS);
  await new Promise((r) => setTimeout(r, 5000));
  await page.evaluate(async (p) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('playshots', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const r = db.transaction('projects').objectStore('projects').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    for (const rec of all) await new Promise((res, rej) => {
      const t = { ...(rec.theme || {}), ...p };
      const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, theme: t, updatedAt: Date.now() });
      r.onsuccess = () => res(); r.onerror = () => rej(r.error);
    });
  }, theme);
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 4000));
  await page.screenshot({ path: `/tmp/real-${tag}-ui.png` });
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => /كل المقاسات/.test(b.textContent || ''));
    btn?.click();
  });
  await new Promise((r) => setTimeout(r, 14000));
  const zips = fs.readdirSync(dl).filter((f) => f.endsWith('.zip'));
  if (zips.length) {
    const out = `/tmp/realout-${tag}`;
    fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
    execFileSync('unzip', ['-o', '-q', path.join(dl, zips[0]), '-d', out]);
    console.log(tag, fs.readdirSync(out).sort().join(' '));
  } else console.log(tag, 'no zip', fs.readdirSync(dl));
  await page.close();
}
await browser.close();
