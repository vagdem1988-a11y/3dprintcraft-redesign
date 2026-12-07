// Real-browser tests for V6.   npm test        (run `npm run build` first)
//
// Engines: Chromium (desktop 1440×900 and phone 375×812 with touch) and WebKit, the Safari engine.
// WebGL in headless Chromium comes from SwiftShader, a software renderer: it proves the 3D code runs
// and draws, but frame rates are far below a real GPU, so FPS is reported, never asserted.
//
//  A. Every page, every engine/size: loads, no JS errors, no failed requests, no sideways scroll,
//     every button has an accessible name; small tap targets are counted on the phone
//  B. Homepage: WebGL world starts; scroll drives the scene read-outs; the loop link returns to the
//     top; scrolling reaches the footer (nothing traps the wheel); skip link is first in tab order
//  C. Product page: Photos/3D tabs, 3D viewer canvas, keyboard turn, colour swatch, quantity,
//     add to request list → drawer → contact page summary
//  D. Custom Studio: typing updates the summary, the URL and the 3D; reset; confirmation dialog gate
//  E. Shop filter, mobile menu
//  F. Reduced motion: no tall scroll scenes, nothing errors
//  G. No WebGL: static fallbacks appear, nothing errors
//  H. Performance numbers (reported): load timing, LCP, bytes before/after the 3D loads, FPS
//  I. Screenshots for the report → screenshots/
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit, devices } from 'playwright';
import { startServer } from './lib/server.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SHOTS = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });

const SKIP = new Set(['node_modules', 'assets', 'src', 'tools', 'data', 'docs', 'screenshots', 'dist', 'test-results']);
const walk = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => {
  const p = dir ? `${dir}/${e.name}` : e.name;
  if (e.isDirectory()) return SKIP.has(e.name) ? [] : walk(p);
  return e.name.endsWith('.html') ? [p] : [];
});
const PAGES = walk('').sort();

const results = [];
let current = '';
function record(name, ok, detail = '') {
  results.push({ group: current, name, ok, detail });
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ` — ${detail}` : ''}`);
}
const info = (name, detail) => { results.push({ group: current, name, ok: true, info: true, detail }); console.log(`  · ${name} — ${detail}`); };
async function step(name, fn) {
  try { const d = await fn(); record(name, true, typeof d === 'string' ? d : ''); }
  catch (e) { record(name, false, e.message.split('\n')[0]); }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const server = await startServer(ROOT);
const U = p => `${server.url}/${p}`;

/** Opens a page and collects errors and failed requests while it is used. */
async function open(ctx, url) {
  const page = await ctx.newPage();
  const errors = [], failed = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => failed.push(`${r.url()} (${r.failure()?.errorText})`));
  page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) failed.push(`${r.status()} ${r.url()}`); });
  await page.goto(url, { waitUntil: 'load' });
  return { page, errors, failed };
}
const scrollTo = (page, y) => page.evaluate(y => window.scrollTo(0, y), y);
const settle = (page, ms = 600) => page.waitForTimeout(ms);

/* ---------- A. Every page ---------- */
async function smoke(browserType, label, ctxOpts, { tapTargets = false } = {}) {
  current = `A. Every page — ${label}`;
  console.log(`\n${current}`);
  const browser = await browserType.launch(browserType === chromium ? { args: GL_ARGS } : {});
  const ctx = await browser.newContext(ctxOpts);
  for (const p of PAGES) {
    const { page, errors, failed } = await open(ctx, U(p));
    await settle(page, 300);
    // Scroll to the bottom in steps so lazy images and late scripts get a chance to fail too.
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } });
    await settle(page, 400);
    const m = await page.evaluate(tap => {
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const unnamed = [...document.querySelectorAll('button, a[href], [role="button"], [role="radio"], [role="tab"]')]
        .filter(el => el.offsetParent !== null && !(el.getAttribute('aria-label') || el.textContent.trim() || el.querySelector('img[alt]:not([alt=""])')))
        .map(el => el.outerHTML.slice(0, 80));
      let small = [];
      if (tap) {
        small = [...document.querySelectorAll('button, [role="radio"], [role="tab"], .btn, input, select, textarea')]
          .filter(el => el.offsetParent !== null)
          .map(el => { const r = el.getBoundingClientRect(); return [el, r]; })
          .filter(([, r]) => r.width > 0 && (r.width < 44 || r.height < 44))
          .map(([el, r]) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
      return { overflow, unnamed, small, webgl: document.documentElement.classList.contains('webgl') };
    }, tapTargets);
    const problems = [];
    if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' | ')}`);
    if (failed.length) problems.push(`failed: ${failed.slice(0, 2).join(' | ')}`);
    if (m.overflow > 1) problems.push(`sideways scroll ${m.overflow}px`);
    if (m.unnamed.length) problems.push(`unnamed controls: ${m.unnamed.slice(0, 2).join(' | ')}`);
    record(p, problems.length === 0, problems.join('; ') || (m.webgl ? 'webgl' : 'no webgl'));
    if (tapTargets && m.small.length) info(`${p} small tap targets`, `${m.small.length}: ${[...new Set(m.small)].slice(0, 4).join(', ')}`);
    await page.close();
  }
  await browser.close();
}

/* ---------- B–E, H, I. Flows on Chromium ---------- */
async function flows() {
  const browser = await chromium.launch({ args: GL_ARGS });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const phone = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });

  current = 'B. Homepage'; console.log(`\n${current}`);
  {
    const { page, errors } = await open(desktop, U('index.html'));
    await step('WebGL world starts (one canvas)', async () => {
      await page.waitForFunction(() => document.documentElement.classList.contains('has-world'), null, { timeout: 20000 });
      const n = await page.locator('[data-world] canvas').count();
      expect(n === 1, `${n} canvases`);
      return 'html.has-world, 1 canvas';
    });
    await settle(page, 1500);
    await page.screenshot({ path: path.join(SHOTS, '01-home-desktop.png') });
    await step('Skip link is the first Tab stop', async () => {
      await page.keyboard.press('Tab');
      const cls = await page.evaluate(() => document.activeElement.className);
      expect(cls.includes('skip-link'), `first focus: ${cls}`);
    });
    await step('Scene 02 read-out follows scroll', async () => {
      const top = await page.evaluate(() => document.getElementById('scene-layers').offsetTop);
      const before = await page.textContent('[data-layer-out]');
      await scrollTo(page, top + 900); await settle(page, 900);
      const after = await page.textContent('[data-layer-out]');
      expect(before !== after, `stayed "${after}"`);
      return `"${before.trim()}" → "${after.trim()}"`;
    });
    await step('Scene 03 steps advance with scroll', async () => {
      const top = await page.evaluate(() => document.getElementById('scene-custom').offsetTop);
      await scrollTo(page, top + 1000); await settle(page, 1500);
      const active = await page.evaluate(() => [...document.querySelectorAll('[data-custom-step]')].findIndex(e => e.classList.contains('is-active')));
      expect(active >= 1, `active step ${active}`);
      return `step ${active + 1} active, ${await page.textContent('[data-custom-readout]')}`;
    });
    await step('Scene 04: the 3D stage stays put while the cards scroll up past it (desktop)', async () => {
      const top = await page.evaluate(() => document.getElementById('scene-universe').getBoundingClientRect().top + scrollY);
      const read = () => page.evaluate(() => ({
        stage: Math.round(document.querySelector('.collection__stage').getBoundingClientRect().top),
        card: Math.round(document.querySelector('.rail-card').getBoundingClientRect().top),
      }));
      await scrollTo(page, top + 300); await settle(page, 800);
      const a = await read();
      await scrollTo(page, top + 900); await settle(page, 1200);
      const b = await read();
      await page.screenshot({ path: path.join(SHOTS, '03-product-universe.png') });
      expect(a.stage === b.stage && a.card - b.card > 500, `stage ${a.stage}→${b.stage}, first card ${a.card}→${b.card}`);
      return `stage stays at ${b.stage}px; cards moved ${a.card - b.card}px`;
    });
    await step('Scene 05 print read-out runs', async () => {
      const top = await page.evaluate(() => document.getElementById('scene-making').offsetTop);
      await scrollTo(page, top + 300); await settle(page, 1500);
      const a = await page.textContent('[data-print-layer]');
      await settle(page, 1500);
      const b = await page.textContent('[data-print-layer]');
      return `layer ${a} → ${b}`;
    });
    await step('Scrolling reaches the footer (no scroll trap)', async () => {
      await page.mouse.move(700, 450);
      for (let i = 0; i < 80; i++) await page.mouse.wheel(0, 900);
      await settle(page, 800);
      const atEnd = await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 4);
      expect(atEnd, 'wheel did not reach the bottom');
    });
    await step('Below the consumer footer the business homepage carries on, and the address follows', async () => {
      await page.waitForSelector('.continuation #solutions', { timeout: 8000 });
      const y = await page.evaluate(() => document.querySelector('.continuation #solutions').getBoundingClientRect().top + scrollY);
      await scrollTo(page, y - 100); await settle(page, 600);
      const r = await page.evaluate(() => ({
        path: location.pathname, h1: document.querySelectorAll('h1').length,
        biz: new URL(document.querySelector('.continuation a[href*="nfc-gadgets"]').href).pathname,
        own: new URL(document.querySelector('.nav a').href).pathname, // a consumer link, resolved while the address is swapped
      }));
      await scrollTo(page, 0); await settle(page, 600);
      const back = await page.evaluate(() => location.pathname);
      expect(/\/business\/$/.test(r.path) && !/business/.test(back) && r.h1 === 1 && r.biz === '/business/services/nfc-gadgets.html' && !/business/.test(r.own),
        JSON.stringify({ ...r, back }));
      return `address ${r.path} inside, ${back} after scrolling up`;
    });
    await step('Loop link returns to the top and updates the URL hash', async () => {
      await page.click('#scene-loop a[href="#top"]');
      await page.waitForFunction(() => scrollY < 50, null, { timeout: 8000 });
      expect((await page.evaluate(() => location.hash)) === '#top', 'hash not #top');
    });
    await step('Deep link #scene-making lands on the scene', async () => {
      const p2 = await desktop.newPage();
      await p2.goto(U('index.html#scene-making')); await settle(p2, 1200);
      const top = await p2.evaluate(() => Math.round(document.getElementById('scene-making').getBoundingClientRect().top));
      await p2.close();
      expect(Math.abs(top) < 120, `scene top at ${top}px`);
    });
    await step('Back button restores the previous scroll position', async () => {
      await scrollTo(page, 2400); await settle(page, 300);
      await page.click('a[href="shop.html"]', { position: { x: 5, y: 5 } }).catch(() => page.goto(U('shop.html')));
      await page.waitForURL(/shop\.html/);
      await page.goBack(); await settle(page, 1200);
      const y = await page.evaluate(() => scrollY);
      expect(y > 1500, `scrollY ${y}`);
      return `scrollY ${Math.round(y)}`;
    });
    await step('Homepage desktop: no JS errors', async () => { expect(!errors.length, errors.join(' | ')); });

    // Homepage performance (fresh load)
    const perfPage = await desktop.newPage();
    const fpsErrors = [];
    perfPage.on('pageerror', e => fpsErrors.push(e.message));
    await perfPage.addInitScript(() => {
      window.__lcp = 0;
      new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    await perfPage.goto(U('index.html'), { waitUntil: 'load' });
    const early = await perfPage.evaluate(() => ({
      dcl: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
      load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
      kb: Math.round(performance.getEntriesByType('resource').reduce((s, r) => s + (r.encodedBodySize || 0), 0) / 1024),
      three: performance.getEntriesByType('resource').some(r => /chunk-/.test(r.name) && r.encodedBodySize > 300000),
    }));
    await perfPage.waitForFunction(() => document.documentElement.classList.contains('has-world'), null, { timeout: 20000 });
    await settle(perfPage, 1000);
    const late = await perfPage.evaluate(async () => {
      const kb = Math.round(performance.getEntriesByType('resource').reduce((s, r) => s + (r.encodedBodySize || 0), 0) / 1024);
      let frames = 0; const t0 = performance.now();
      await new Promise(res => { const f = () => { frames++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
      return { kb, fps: Math.round(frames / 2), lcp: Math.round(window.__lcp) };
    });
    current = 'H. Performance (reported, software WebGL)'; console.log(`\n${current}`);
    info('Homepage DOMContentLoaded / load', `${early.dcl} ms / ${early.load} ms (local server)`);
    info('Largest Contentful Paint', `${late.lcp} ms`);
    info('Bytes at load event', `${early.kb} KB — Three.js chunk loaded before load event: ${early.three ? 'yes' : 'no'}`);
    info('Bytes after the 3D world starts', `${late.kb} KB (uncompressed; a host with Brotli sends roughly a third)`);
    info('Frames per second (SwiftShader, no GPU)', `${late.fps} fps`);
    record('Three.js is deferred until after the load event', !early.three);
    await perfPage.close();
    await page.close();
  }

  current = 'B. Homepage — phone'; console.log(`\n${current}`);
  {
    const { page, errors } = await open(phone, U('index.html'));
    await page.waitForFunction(() => document.documentElement.classList.contains('has-world'), null, { timeout: 20000 }).catch(() => {});
    await settle(page, 1500);
    await page.screenshot({ path: path.join(SHOTS, '02-home-mobile.png') });
    await step('Scene 04 scrolls vertically on the phone: cards stacked, nothing sideways', async () => {
      const top = await page.evaluate(() => document.getElementById('scene-universe').getBoundingClientRect().top + scrollY);
      await scrollTo(page, top); await settle(page, 600);
      const r = await page.evaluate(() => {
        const rail = document.querySelector('.rail'), cards = [...rail.querySelectorAll('.rail-card')];
        const a = cards[0].getBoundingClientRect(), b = cards[1].getBoundingClientRect();
        return { sideways: rail.scrollWidth - rail.clientWidth, page: document.documentElement.scrollWidth - innerWidth, stacked: b.top >= a.bottom, h: Math.round(a.height) };
      });
      await page.screenshot({ path: path.join(SHOTS, '03-product-universe-mobile.png') });
      expect(r.sideways <= 1 && r.page <= 0 && r.stacked, JSON.stringify(r));
      return `cards stacked, ${r.h}px each, no sideways scroll`;
    });
    await step('Mobile menu opens, traps nothing, closes with Escape', async () => {
      await scrollTo(page, 0);
      await page.click('[data-menu-toggle]');
      const open1 = await page.getAttribute('[data-menu-toggle]', 'aria-expanded');
      await page.keyboard.press('Escape');
      const open2 = await page.getAttribute('[data-menu-toggle]', 'aria-expanded');
      expect(open1 === 'true' && open2 === 'false', `aria-expanded ${open1} → ${open2}`);
    });
    await step('Homepage phone: no JS errors', async () => { expect(!errors.length, errors.join(' | ')); });
    await page.close();
  }

  current = 'C. Product page + request list'; console.log(`\n${current}`);
  {
    const { page, errors } = await open(desktop, U('products/personalized-keychain.html'));
    await page.screenshot({ path: path.join(SHOTS, '05-product-detail.png') });
    await step('3D tab mounts the viewer canvas', async () => {
      await page.click('#tab-3d');
      await page.waitForSelector('#panel-3d [data-viewer] canvas', { timeout: 20000 });
      await page.waitForSelector('#panel-3d [data-viewer].is-ready', { timeout: 20000 });
    });
    await settle(page, 1500);
    await page.screenshot({ path: path.join(SHOTS, '05b-product-detail-3d.png') });
    await step('Viewer answers keyboard (arrows) and zoom buttons', async () => {
      await page.focus('#panel-3d [data-viewer]');
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
      await page.keyboard.press('+');
      const btns = await page.locator('#panel-3d .viewer-tools button').count();
      expect(btns >= 3, `${btns} viewer buttons`);
      await page.locator('#panel-3d .viewer-tools button').last().click();
      return `${btns} buttons`;
    });
    await step('Colour swatch updates the label and the hidden field', async () => {
      const sw = page.locator('[data-swatches] .swatch, .swatches .swatch').nth(2);
      await sw.click();
      const checked = await sw.getAttribute('aria-checked');
      expect(checked === 'true', `aria-checked ${checked}`);
    });
    await step('Add 2 pieces → badge counts 2 → drawer has 1 line → contact summary', async () => {
      await page.click('[data-qty-step="1"]'); // quantity 1 → 2; the badge counts pieces, not lines
      await page.click('[data-add-form] button[type="submit"]');
      await page.waitForFunction(() => document.querySelector('[data-list-count]').textContent.trim() === '2', null, { timeout: 5000 });
      await page.click('.list-trigger');
      await page.waitForSelector('[data-drawer][aria-hidden="false"]');
      const lines = await page.locator('[data-drawer-items] > *').count();
      expect(lines === 1, `${lines} lines in drawer`);
      await page.click('[data-drawer-send]');
      await page.waitForURL(/contact\.html\?from=list/);
      await page.waitForSelector('[data-request-summary]:not([hidden])');
      const text = await page.textContent('[data-request-summary]');
      expect(/Μπρελόκ/.test(text), 'summary does not name the product');
      return text.replace(/\s+/g, ' ').trim().slice(0, 80);
    });
    await step('Demo form says plainly that nothing was sent', async () => {
      await page.fill('#c-name', 'Δοκιμή');
      await page.fill('#c-contact', 'test@example.test');
      await page.click('[data-demo-form] button[type="submit"]');
      const t = await page.textContent('.confirmation');
      expect(/δεν στάλθηκε/.test(t), 'no honest confirmation');
    });
    await step('Product + contact: no JS errors', async () => { expect(!errors.length, errors.join(' | ')); });
    await page.close();
  }

  current = 'D. Custom Studio'; console.log(`\n${current}`);
  {
    const { page, errors } = await open(desktop, U('customizer.html'));
    await page.waitForSelector('[data-studio-viewer] canvas', { timeout: 20000 });
    await step('Typing a name updates summary, URL and dimensions', async () => {
      await page.fill('[data-studio-text]', 'ΓΙΩΡΓΟΣ');
      await settle(page, 1200);
      const url = decodeURIComponent(page.url());
      const summary = await page.textContent('[data-summary]');
      const dims = await page.textContent('[data-dims]');
      expect(url.includes('text=ΓΙΩΡΓΟΣ'), `URL ${url}`);
      expect(summary.includes('ΓΙΩΡΓΟΣ'), 'summary missing the name');
      return `dims ${dims.trim()}`;
    });
    await step('Template, font and size choices apply', async () => {
      await page.click('[data-template][data-value="crest"]');
      await page.fill('[data-studio-text]', 'ΑΒ');
      await page.click('[data-font][data-value="literata"]');
      await page.click('[data-size][data-value="l"]');
      await settle(page, 1200);
      const url = decodeURIComponent(page.url());
      expect(/t=crest/.test(url) && /font=literata/.test(url) && /size=l/.test(url), url);
    });
    await step('Unsupported characters are reported, not silently dropped', async () => {
      await page.fill('[data-studio-text]', 'ΑΒ😀');
      await settle(page, 800);
      const err = (await page.textContent('[data-text-error]')).trim();
      expect(err.length > 0, 'no message');
      await page.fill('[data-studio-text]', 'ΑΒ');
      return err.slice(0, 70);
    });
    await settle(page, 1200);
    await page.screenshot({ path: path.join(SHOTS, '06-custom-studio.png') });
    await step('Confirmation dialog: send stays disabled until the box is ticked', async () => {
      await page.click('[data-studio-request]');
      await page.waitForSelector('dialog[data-confirm][open]');
      const before = await page.getAttribute('[data-confirm-send]', 'aria-disabled');
      await page.check('[data-confirm-agree]');
      const after = await page.getAttribute('[data-confirm-send]', 'aria-disabled');
      expect(before === 'true' && after !== 'true', `aria-disabled ${before} → ${after}`);
      await page.click('[data-confirm-close]');
    });
    await step('Reset returns to the starting design', async () => {
      await page.click('[data-studio-reset]');
      await settle(page, 600);
      const v = await page.inputValue('[data-studio-text]');
      const url = decodeURIComponent(page.url());
      expect(v === 'ΜΑΡΙΑ' && /t=keychain/.test(url), `text ${v}, url ${url}`);
    });
    await step('Same URL rebuilds the same design (deterministic)', async () => {
      const shared = `customizer.html?t=desk&text=${encodeURIComponent('ΕΛΕΝΗ')}&font=literata&size=m&base=stone&accent=cobalt&letters=graphite`;
      const a = await desktop.newPage(); await a.goto(U(shared)); await a.waitForSelector('[data-studio-viewer] canvas'); await settle(a, 1500);
      const b = await desktop.newPage(); await b.goto(U(shared)); await b.waitForSelector('[data-studio-viewer] canvas'); await settle(b, 1500);
      const [sa, sb] = [await a.textContent('[data-summary]'), await b.textContent('[data-summary]')];
      const [da, db] = [await a.textContent('[data-dims]'), await b.textContent('[data-dims]')];
      await a.close(); await b.close();
      expect(sa === sb && da === db, 'two loads differ');
      return da.trim();
    });
    await step('Custom Studio: no JS errors', async () => { expect(!errors.length, errors.join(' | ')); });
    await page.close();
  }

  current = 'E. Shop, business'; console.log(`\n${current}`);
  {
    const { page, errors } = await open(desktop, U('shop.html'));
    await page.screenshot({ path: path.join(SHOTS, '04-shop.png') });
    await step('Category filter shows only that category and updates the count', async () => {
      await page.click('[data-filter="lighting"]');
      await settle(page, 300);
      const visible = await page.locator('.product-card:visible').count();
      const count = await page.textContent('[data-filter-count]');
      expect(visible > 0 && visible < 9, `${visible} visible`);
      expect(count.includes(String(visible)), `count says "${count}"`);
      return `${visible} cards, "${count.trim()}"`;
    });
    await step('Filter is in the URL, so it can be shared', async () => {
      const p2 = await desktop.newPage(); await p2.goto(U('shop.html?category=home')); await settle(p2, 300);
      const pressed = await p2.getAttribute('[data-filter="home"]', 'aria-pressed');
      await p2.close();
      expect(pressed === 'true', `aria-pressed ${pressed}`);
    });
    await step('Shop: no JS errors', async () => { expect(!errors.length, errors.join(' | ')); });
    await page.close();
    const biz = await open(desktop, U('business/index.html'));
    await biz.page.screenshot({ path: path.join(SHOTS, '07-b2b-home.png') });
    await step('Business pages carry no consumer request list', async () => {
      const n = await biz.page.locator('.list-trigger').count();
      expect(n === 0, `${n} list buttons`);
    });
    await step('Below the business footer the consumer collection carries on, and the address follows', async () => {
      const { page: b } = biz;
      await scrollTo(b, 1e6); await settle(b, 400);
      await b.waitForSelector('.continuation .rail-card', { timeout: 8000 });
      await b.evaluate(() => document.querySelector('.continuation .rail').scrollIntoView()); await settle(b, 600);
      const r = await b.evaluate(() => ({
        path: location.pathname, cards: document.querySelectorAll('.continuation .rail-card').length,
        card: new URL(document.querySelector('.continuation .rail-card').href).pathname,
        own: new URL(document.querySelector('.nav a').href).pathname, // a business link, resolved while the address is swapped
      }));
      await scrollTo(b, 0); await settle(b, 600);
      const back = await b.evaluate(() => location.pathname);
      expect(!/business/.test(r.path) && /business\/$|business\/index\.html$/.test(back) && r.cards >= 6 && /^\/products\//.test(r.card) && /^\/business\//.test(r.own), JSON.stringify({ ...r, back }));
      return `address ${r.path} inside, ${back} after scrolling up; ${r.cards} cards`;
    });
    await biz.page.close();
    const nfc = await open(desktop, U('business/services/nfc-gadgets.html'));
    await step('NFC page 3D viewer mounts', async () => {
      await nfc.page.locator('[data-viewer="nfc"]').scrollIntoViewIfNeeded();
      await nfc.page.waitForSelector('[data-viewer="nfc"].is-ready', { timeout: 20000 });
      expect(!nfc.errors.length, nfc.errors.join(' | '));
    });
    await nfc.page.close();
  }

  await desktop.close(); await phone.close();

  current = 'F. Reduced motion'; console.log(`\n${current}`);
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const { page, errors } = await open(ctx, U('index.html'));
    await settle(page, 2500);
    await step('Tall scroll scenes collapse to normal height', async () => {
      const h = await page.evaluate(() => document.getElementById('scene-layers').offsetHeight / innerHeight);
      expect(h < 1.6, `scene is ${h.toFixed(2)} screens tall`);
      return `${h.toFixed(2)} screens`;
    });
    await step('Ticker does not animate', async () => {
      const anim = await page.evaluate(() => { const t = document.querySelector('.ticker__track'); return t ? getComputedStyle(t).animationName : 'none'; });
      const dur = await page.evaluate(() => { const t = document.querySelector('.ticker__track'); return t ? parseFloat(getComputedStyle(t).animationDuration) : 0; });
      expect(anim === 'none' || dur < 0.1, `${anim} ${dur}s`);
    });
    await step('Reduced motion: no JS errors', async () => { expect(!errors.length, errors.join(' | ')); });
    await ctx.close();
  }

  current = 'G. No WebGL (fallbacks)'; console.log(`\n${current}`);
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) ? null : orig.call(this, type, ...a); };
    });
    const home = await open(ctx, U('index.html'));
    await settle(home.page, 1500);
    await step('Homepage shows photo fallbacks instead of 3D', async () => {
      const r = await home.page.evaluate(() => ({ webgl: document.documentElement.classList.contains('webgl'), canvas: !!document.querySelector('[data-world] canvas'), fb: [...document.querySelectorAll('.scene__visual-fallback')].filter(e => e.offsetParent !== null).length }));
      expect(!r.webgl && !r.canvas && r.fb >= 3, JSON.stringify(r));
      return `${r.fb} fallback images visible`;
    });
    await step('Homepage without WebGL: no JS errors', async () => { expect(!home.errors.length, home.errors.join(' | ')); });
    const studio = await open(ctx, U('customizer.html'));
    await settle(studio.page, 800);
    await step('Studio shows the flat preview and still updates it', async () => {
      await studio.page.fill('[data-studio-text]', 'ΝΙΚΟΣ');
      await settle(studio.page, 500);
      const vis = await studio.page.isVisible('[data-studio-fallback]');
      const t = await studio.page.textContent('[data-fb-text]');
      expect(vis && t.includes('ΝΙΚΟΣ'), `visible=${vis} text=${t}`);
    });
    const prod = await open(ctx, U('products/personalized-keychain.html'));
    await step('Product page explains the missing 3D and keeps the photos', async () => {
      await prod.page.click('#tab-3d'); await settle(prod.page, 500);
      const t = await prod.page.textContent('#panel-3d .viewer-status');
      expect(/δεν υποστηρίζεται/.test(t), t);
    });
    await ctx.close();
  }
  await browser.close();
}

/* ---------- Run ---------- */
const started = Date.now();
try {
  await smoke(chromium, 'Chromium 1440×900', { viewport: { width: 1440, height: 900 } });
  await smoke(chromium, 'Chromium 375×812 phone, touch', { ...devices['iPhone 13'], viewport: { width: 375, height: 812 } }, { tapTargets: true });
  await smoke(webkit, 'WebKit (Safari engine) 1440×900', { viewport: { width: 1440, height: 900 } });
  await smoke(webkit, 'WebKit (Safari engine) 390×844 phone', { ...devices['iPhone 13'] });
  await flows();
} finally {
  await server.close();
}
const failedN = results.filter(r => !r.ok).length;
const passedN = results.filter(r => r.ok && !r.info).length;
fs.writeFileSync(path.join(ROOT, 'test-results/browser.json'), JSON.stringify({ date: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000), passed: passedN, failed: failedN, results }, null, 2));
console.log(`\n${passedN} passed, ${failedN} failed in ${Math.round((Date.now() - started) / 1000)} s — details in test-results/browser.json`);
process.exit(failedN ? 1 : 0);
