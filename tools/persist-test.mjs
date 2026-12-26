import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));
const input = await page.$('input[type=file]');
await input.uploadFile('/tmp/bleed.png');
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /الإعدادات|Settings/.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 500));
await page.evaluate(() => {
  const inputs = Array.from(document.querySelectorAll('.modal-body .input'));
  const nameInput = inputs.find((i) => i.placeholder === '' || true);
  // set app name through React's setter
  const setValue = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const fields = Array.from(document.querySelectorAll('.modal-body .input'));
  const nameField = fields.find((f) => f.value === '' && f.offsetParent);
  if (nameField) setValue(nameField, 'My RSS App');
  const rows = Array.from(document.querySelectorAll('.modal-body .row2 .input'));
  if (rows[0]) setValue(rows[0], 'My RSS App');
  if (rows[1]) setValue(rows[1], 'reads without noise');
});
await new Promise((r) => setTimeout(r, 2500));
await page.evaluate(() => document.querySelector('.modal-head .btn')?.click());
await new Promise((r) => setTimeout(r, 1500));
const before = await page.evaluate(() => {
  const db = indexedDB.open('playshots');
  return new Promise((res) => {
    db.onsuccess = () => {
      const tx = db.result.transaction('projects', 'readonly');
      const all = tx.objectStore('projects').getAll();
      all.onsuccess = () => res(all.result.map((p) => ({ name: p.name, appName: p.appName, shots: p.shots.length, icon: p.icon.length, shot0: p.shots[0]?.src?.length ?? 0 })));
    };
    db.onerror = () => res('db error');
  });
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2000));
const after = await page.evaluate(() => ({
  shots: document.querySelectorAll('.shot-card').length,
  canvas: Boolean(document.querySelector('.stage-canvas')),
  nameField: Array.from(document.querySelectorAll('.modal-body .input')).length,
}));
await page.screenshot({ path: '/tmp/persist-after.png' });
console.log('stored:', JSON.stringify(before));
console.log('after reload:', JSON.stringify(after));
await browser.close();
