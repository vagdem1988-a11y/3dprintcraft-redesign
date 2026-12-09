// Renders a still image of every 3D model, with the site's own viewer code.   npm run renders
//
//   assets/img/renders/<model>.webp   900×900, transparent — card and OG image for products
//                                     that have no real photo yet (marked "3D preview" on the card)
//   assets/img/og-default.jpg         1200×630 share image: official logo + headline + hero keychain
//
// Run `npm run build` afterwards: the build switches cards to a render when one exists.
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import sharp from 'sharp';
import { chromium } from 'playwright';
import { startServer } from './lib/server.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'test-results/render');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'assets/img/renders'), { recursive: true });

await esbuild.build({ entryPoints: [path.join(ROOT, 'tools/render-entry.js')], bundle: true, format: 'esm', outfile: path.join(OUT, 'render.js'), logLevel: 'warning' });
const page = (body, style = '') => `<!DOCTYPE html><html lang="el" data-root="../../"><head><meta charset="utf-8">
<link rel="stylesheet" href="../../assets/css/v6.css"><style>html,body{margin:0;background:transparent}${style}</style></head>
<body>${body}<script type="module" src="render.js"></script></body></html>`;
fs.writeFileSync(path.join(OUT, 'models.html'), page('<div id="stage" class="viewer" style="width:900px;height:900px;border-radius:0;background:transparent"></div>', '.viewer-hud,.viewer-label{display:none}'));
fs.writeFileSync(path.join(OUT, 'og.html'), page(`
<div id="og" style="width:1200px;height:630px;display:grid;grid-template-columns:520px 1fr;background:#F1F0EA;position:relative;overflow:hidden">
  <div style="padding:56px;display:grid;align-content:space-between">
    <img src="../../assets/img/logo-badge-192.webp" width="96" height="96" alt="">
    <div><p style="font:800 76px/0.95 'Inter Tight',sans-serif;letter-spacing:-.04em;color:#252831;margin:0">ΟΙ ΙΔΕΕΣ<br>ΠΑΙΡΝΟΥΝ<br>ΜΟΡΦΗ<span style="color:#2F5BFF">.</span></p>
    <p style="font:600 22px/1.3 'Inter',sans-serif;color:#5b5f6a;margin:20px 0 0">Στούντιο 3D εκτύπωσης · Πάτρα</p></div>
  </div>
  <div id="stage" class="viewer" style="height:630px;border-radius:0;background:transparent"></div>
</div>`, '.viewer-hud,.viewer-label{display:none}'));

const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8'));
// One render per model id, with the options of the first product that uses it.
const jobs = new Map();
for (const p of [...catalogue.products, ...catalogue.business]) if (p.model && !jobs.has(p.model)) jobs.set(p.model, p.modelOptions || {});
if (!jobs.has('nfc')) jobs.set('nfc', {});

const server = await startServer(ROOT);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  const tab = await ctx.newPage();
  const errors = [];
  tab.on('pageerror', e => errors.push(e.message));
  tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await tab.goto(`${server.url}/test-results/render/models.html`);
  await tab.waitForFunction(() => typeof window.renderModel === 'function');
  for (const [id, opts] of jobs) {
    const info = await tab.evaluate(([i, o]) => window.renderModel(i, o), [id, opts]);
    const png = await tab.locator('#stage').screenshot({ omitBackground: true });
    const file = path.join(ROOT, `assets/img/renders/${id}.webp`);
    await sharp(png).webp({ quality: 86, alphaQuality: 90 }).toFile(file);
    console.log(`render ${id.padEnd(11)} ${info.sizeMm.w}×${info.sizeMm.h}×${info.sizeMm.d} mm → ${path.relative(ROOT, file)} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
    await tab.evaluate(() => window.disposeModel());
  }

  await tab.setViewportSize({ width: 1200, height: 630 });
  await tab.goto(`${server.url}/test-results/render/og.html`);
  await tab.waitForFunction(() => typeof window.renderModel === 'function');
  await tab.evaluate(() => document.fonts.ready);
  await tab.evaluate(() => window.renderModel('keychain', { text: '3D PRINT\nCRAFT', base: 'graphite', letters: 'cobalt' }));
  const og = await tab.locator('#og').screenshot();
  await sharp(og).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(ROOT, 'assets/img/og-default.jpg'));
  console.log('render og-default.jpg 1200×630');
  if (errors.length) { console.log('\nbrowser errors:'); errors.forEach(e => console.log('  ✗ ' + e)); process.exitCode = 1; }
} finally {
  await browser.close();
  await server.close();
}
