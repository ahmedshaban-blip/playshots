import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const results = [];
for (const [tag, inset] of [['gap0', 0], ['gap3', 0.03]]) {
  const dl = `/tmp/dl-${tag}`;
  fs.rmSync(dl, { recursive: true, force: true });
  fs.mkdirSync(dl, { recursive: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  const client = await page.target().createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await page.goto(`http://localhost:4173/?v=${Date.now()}`, { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1000));
  const input = await page.$('input[type=file]');
  await input.uploadFile(process.env.CAP || '/tmp/shortband.png');
  await new Promise((r) => setTimeout(r, 2500));
  await page.evaluate(async (p) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('playshots', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const r = db.transaction('projects').objectStore('projects').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    for (const rec of all) await new Promise((res, rej) => {
      const t = { ...(rec.theme || {}), ...p };
      const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, theme: t, updatedAt: Date.now() });
      r.onsuccess = () => res(); r.onerror = () => rej(r.error);
    });
  }, { chrome: 'off', screenInset: inset });
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 2500));
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => /كل المقاسات/.test(b.textContent || ''));
    btn?.click();
  });
  await new Promise((r) => setTimeout(r, 12000));
  const files = fs.readdirSync(dl).filter((f) => f.endsWith('.zip'));
  console.log(tag, 'zips:', files);
  if (files.length) {
    const out = `/tmp/unz-${tag}`;
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    execFileSync('unzip', ['-o', '-q', path.join(dl, files[0]), '-d', out]);
    const phone = fs.readdirSync(out).find((f) => /1080x1920/.test(f) && /phone|هاتف|phone/.test(f)) || fs.readdirSync(out).find((f) => /1080x1920/.test(f));
    console.log(tag, 'phone file:', phone, fs.readdirSync(out));
    results.push([tag, path.join(out, phone)]);
  }
  await page.close();
}
await browser.close();
console.log(JSON.stringify(results));
