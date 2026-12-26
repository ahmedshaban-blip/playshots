import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 800 });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate(() => {
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ appName: 'Nabd Reader', tagline: 'بدون ضجيج' }));
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1500));
const out = await page.evaluate(async () => {
  const stored = localStorage.getItem('playshots.settings.v1');
  const db = await new Promise((res) => {
    const r = indexedDB.open('playshots');
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });
  let projects = 'no-db';
  if (db && db.objectStoreNames.contains('projects')) {
    projects = await new Promise((res) => {
      const g = db.transaction('projects', 'readonly').objectStore('projects').getAll();
      g.onsuccess = () => res(g.result.map((p) => ({ name: p.name, appName: p.appName })));
    });
  }
  return { stored, projects };
});
console.log(JSON.stringify(out));
await browser.close();
