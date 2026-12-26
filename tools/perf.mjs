// Blind performance probe for the PlayShots stage canvas.
// Measures: pointer events/s, frames/s, compose (full recompose) calls per drag,
// canvas allocations, image readbacks, long tasks, CDP perf counters, and a
// sampling profile by function so the dominant cost is named, not guessed.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const OUT = process.env.OUT || '/tmp/perf.json';
const URL = process.env.APP || 'http://127.0.0.1:4173/';
const SCEN = (process.env.SCEN || 'drag-pan-zoom').split(',');
const VIEW = (process.env.VIEW || '1600x1000@1').split('@');
const [VW, VH] = VIEW[0].split('x').map(Number);
const DSF = Number(VIEW[1] || 1);
const THROTTLE = Number(process.env.THROTTLE || 1);

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--disable-gpu-vsync'],
});
const page = await browser.newPage();
await page.setViewport({ width: VW, height: VH, deviceScaleFactor: DSF });
page.on('pageerror', (e) => console.log('pageerror:', e.message));

const client = await page.target().createCDPSession();
await client.send('Performance.enable');
if (THROTTLE > 1) await client.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });

// ---- instrumentation, installed before app code runs ----------------------
await page.evaluateOnNewDocument(() => {
  const S = (window.__perf = {
    pointermove: 0,
    pointerdown: 0,
    wheel: 0,
    touchmove: 0,
    raf: [],
    frames: [],
    compose: 0, // warpPlate calls (full recompose of the plate) — getImageData on a non-320 canvas
    analyze: 0, // analyzeCapture calls (getImageData on the 320px probe canvas)
    canvases: [], // sizes of every canvas created
    ctxs: 0,
    readbacks: 0,
    readbackMs: 0,
    drawImage: 0,
    drawImageMs: 0,
    filters: 0,
    rects: 0,
    putImageData: 0,
    longtasks: [],
    on: false,
    reset() {
      this.pointermove = 0; this.pointerdown = 0; this.wheel = 0; this.touchmove = 0;
      this.raf = []; this.frames = []; this.compose = 0; this.analyze = 0;
      this.canvases = []; this.ctxs = 0; this.readbacks = 0; this.readbackMs = 0;
      this.drawImage = 0; this.drawImageMs = 0; this.filters = 0; this.rects = 0;
      this.putImageData = 0; this.longtasks = [];
    },
  });

  // frame timing
  const tick = () => {
    const t = performance.now();
    if (S.on) S.frames.push(t);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const P = CanvasRenderingContext2D.prototype;
  const gid = P.getImageData;
  P.getImageData = function (...args) {
    if (S.on) {
      const c = this.canvas;
      if (c && c.width === 320) S.analyze++;
      else S.compose++;
      S.readbacks++;
      const t0 = performance.now();
      const out = gid.apply(this, args);
      S.readbackMs += performance.now() - t0;
      return out;
    }
    return gid.apply(this, args);
  };
  const pid = P.putImageData;
  P.putImageData = function (...args) {
    if (S.on) S.putImageData++;
    return pid.apply(this, args);
  };
  const di = P.drawImage;
  P.drawImage = function (...args) {
    if (!S.on) return di.apply(this, args);
    S.drawImage++;
    const t0 = performance.now();
    const out = di.apply(this, args);
    S.drawImageMs += performance.now() - t0;
    return out;
  };
  const fdesc = Object.getOwnPropertyDescriptor(P, 'filter');
  Object.defineProperty(P, 'filter', {
    get() { return fdesc.get.call(this); },
    set(v) {
      if (S.on && v && v !== 'none') S.filters++;
      fdesc.set.call(this, v);
    },
  });

  const create = document.createElement.bind(document);
  document.createElement = function (tag, ...rest) {
    const el = create(tag, ...rest);
    if (S.on && String(tag).toLowerCase() === 'canvas') {
      const gc = el.getContext.bind(el);
      el.getContext = function (...a) {
        if (!el.__counted) { el.__counted = true; S.canvases.push([el.width, el.height]); }
        return gc(...a);
      };
    }
    return el;
  };
  const gbcr = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    if (S.on) S.rects++;
    return gbcr.call(this);
  };

  new PerformanceObserver((list) => {
    if (!S.on) return;
    for (const e of list.getEntries()) S.longtasks.push([e.startTime, e.duration]);
  }).observe({ type: 'longtask', buffered: false });

  addEventListener('pointermove', () => { if (S.on) S.pointermove++; }, true);
  addEventListener('pointerdown', () => { if (S.on) S.pointerdown++; }, true);
  addEventListener('wheel', () => { if (S.on) S.wheel++; }, true);
  addEventListener('touchmove', () => { if (S.on) S.touchmove++; }, true);
});

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await new Promise((r) => setTimeout(r, 1200));

// Load the shipped sample project: real 1080x2340 raster captures, real text.
const seeded = await page.evaluate(() => {
  const btns = Array.from(document.querySelectorAll('button'));
  const b = btns.find((x) => /مثال|sample|تجربة/i.test(x.textContent || ''));
  if (b) { b.click(); return b.textContent; }
  return null;
});
await new Promise((r) => setTimeout(r, 3500));

const geom = await page.evaluate(() => {
  const stage = document.querySelector('.stage');
  const r = stage.getBoundingClientRect();
  const canvas = document.querySelector('.stage-canvas');
  return {
    stage: { x: r.x, y: r.y, w: r.width, h: r.height },
    canvas: { w: canvas.width, h: canvas.height, cssW: canvas.clientWidth, cssH: canvas.clientHeight },
    shots: document.querySelectorAll('.shot-card').length,
  };
});

async function metrics() {
  const m = await client.send('Performance.getMetrics');
  const o = {};
  for (const { name, value } of m.metrics) o[name] = value;
  return o;
}

async function profile(fn) {
  await client.send('Profiler.enable');
  await client.send('Profiler.setSamplingInterval', { interval: 200 });
  await client.send('Profiler.start');
  await fn();
  const { profile } = await client.send('Profiler.stop');
  // self time by function name
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas || [];
  for (let i = 0; i < profile.samples.length; i++) {
    const node = byId.get(profile.samples[i]);
    if (!node) continue;
    const cf = node.callFrame;
    const key = `${cf.functionName || '(anon)'} @ ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
    self.set(key, (self.get(key) || 0) + (dt[i] || 0));
  }
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  return {
    totalMs: Math.round(total / 1000),
    top: [...self.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 22)
      .map(([k, v]) => [k, Math.round(v / 1000)]),
  };
}

function frameStats(frames) {
  if (frames.length < 3) return { frames: frames.length };
  const gaps = [];
  for (let i = 1; i < frames.length; i++) gaps.push(frames[i] - frames[i - 1]);
  const sorted = [...gaps].sort((a, b) => a - b);
  const p = (q) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] * 10) / 10;
  const span = (frames[frames.length - 1] - frames[0]) / 1000;
  return {
    frames: frames.length,
    fps: Math.round((frames.length / span) * 10) / 10,
    p50: p(0.5),
    p95: p(0.95),
    max: Math.round(Math.max(...gaps) * 10) / 10,
    over20ms: gaps.filter((g) => g > 20).length,
    over33ms: gaps.filter((g) => g > 33).length,
    over50ms: gaps.filter((g) => g > 50).length,
  };
}

const cx = Math.round(geom.stage.x + geom.stage.w / 2);
const cy = Math.round(geom.stage.y + geom.stage.h / 2);

async function runScenario(name, driver) {
  await page.evaluate(() => { window.__perf.reset(); window.__perf.on = true; });
  const m0 = await metrics();
  const t0 = Date.now();
  const prof = await profile(() => driver());
  const wall = Date.now() - t0;
  const m1 = await metrics();
  const s = await page.evaluate(() => {
    const S = window.__perf;
    S.on = false;
    return {
      pointermove: S.pointermove,
      pointerdown: S.pointerdown,
      wheel: S.wheel,
      compose: S.compose,
      analyze: S.analyze,
      canvases: S.canvases.length,
      canvasSizes: S.canvases.slice(0, 6),
      readbacks: S.readbacks,
      readbackMs: Math.round(S.readbackMs),
      drawImage: S.drawImage,
      drawImageMs: Math.round(S.drawImageMs),
      putImageData: S.putImageData,
      filters: S.filters,
      rects: S.rects,
      frames: S.frames,
      longtasks: S.longtasks,
    };
  });
  const d = (k) => Math.round(((m1[k] || 0) - (m0[k] || 0)) * 1000) / 1000;
  return {
    name,
    wallMs: wall,
    ...s,
    frames: undefined,
    frame: frameStats(s.frames),
    longtaskCount: s.longtasks.length,
    longtaskMs: Math.round(s.longtasks.reduce((a, b) => a + b[1], 0)),
    longtaskMax: s.longtasks.length ? Math.round(Math.max(...s.longtasks.map((l) => l[1]))) : 0,
    taskMs: d('TaskDuration'),
    scriptMs: d('ScriptDuration'),
    layoutMs: d('LayoutDuration'),
    styleMs: d('RecalcStyleDuration'),
    layoutCount: d('LayoutCount'),
    styleCount: d('RecalcStyleCount'),
    profile: prof,
  };
}

async function drag(x0, y0, dx, dy, steps = 120, stepMs = 16) {
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1, buttons: 1 });
  for (let i = 1; i <= steps; i++) {
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x: x0 + (dx * i) / steps, y: y0 + (dy * i) / steps, button: 'left', buttons: 1,
    });
    if (stepMs) await new Promise((r) => setTimeout(r, stepMs));
  }
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x0 + dx, y: y0 + dy, button: 'left', buttons: 0 });
}

async function wheel(x, y, n = 30, delta = -60, stepMs = 16) {
  for (let i = 0; i < n; i++) {
    await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: delta });
    if (stepMs) await new Promise((r) => setTimeout(r, stepMs));
  }
}

async function pinch(x, y, n = 40, stepMs = 16) {
  const pts = (d) => [
    { x: x - d, y, id: 1 },
    { x: x + d, y, id: 2 },
  ];
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(40) });
  for (let i = 1; i <= n; i++) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(40 + i * 3) });
    if (stepMs) await new Promise((r) => setTimeout(r, stepMs));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const results = [];
for (const name of SCEN) {
  if (name === 'drag-phone') results.push(await runScenario('drag-phone', () => drag(cx, cy, 140, 70)));
  if (name === 'drag-pan') results.push(await runScenario('drag-pan', () => drag(Math.round(geom.stage.x + geom.stage.w * 0.14), Math.round(geom.stage.y + geom.stage.h * 0.16), 120, 80)));
  if (name === 'zoom') results.push(await runScenario('zoom', () => wheel(cx, cy, 30, -60)));
  if (name === 'pinch') results.push(await runScenario('pinch', () => pinch(cx, cy, 40)));
  if (name === 'drag-burst') results.push(await runScenario('drag-burst', () => drag(cx, cy, 140, 70, 120, 0)));
  if (name === 'zoom-burst') results.push(await runScenario('zoom-burst', () => wheel(cx, cy, 100, -40, 0)));
  await new Promise((r) => setTimeout(r, 400));
  // reset view between scenarios so each starts from the fit
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => /ملاءمة|fit/i.test(x.textContent || ''));
    b?.click();
  });
  await new Promise((r) => setTimeout(r, 300));
}

const report = { url: URL, viewport: `${VW}x${VH}@${DSF}`, throttle: THROTTLE, seeded, geom, results };
fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1).slice(0, 12000));
await browser.close();
