// Exports the shipped sample project through the real export button and keeps
// the PNG, so a before/after run can be compared byte for byte.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import crypto from 'node:crypto';

const OUT = process.env.OUTDIR || '/tmp/exp';
const URL = process.env.APP || 'http://127.0.0.1:4173/';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
// The grain tile is 16k random values drawn once per page load; seed Math.random
// before any app code so two runs of the same build encode the same bytes.
await page.evaluateOnNewDocument(() => {
  let seed = 12345;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
});
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT });
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /مثال|sample|تجربة/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 3500));
for (const size of ['1080×1920', '1200×1920', '1600×2560', '1024×500']) {
  await page.evaluate((label) => {
    const btn = Array.from(document.querySelectorAll('.seg-btn')).find((b) => (b.textContent || '').replace(/\s/g, '') === label);
    btn?.click();
  }, size);
  await new Promise((r) => setTimeout(r, 600));
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => /نزّل الصورة دي/.test(x.textContent || ''));
    b?.click();
  });
  await new Promise((r) => setTimeout(r, 4000));
}
const files = fs.readdirSync(OUT).filter((f) => f.endsWith('.png')).sort();
const hashes = files.map((f) => {
  const buf = fs.readFileSync(`${OUT}/${f}`);
  return { file: f, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16) };
});
console.log(JSON.stringify(hashes, null, 1));
await browser.close();
