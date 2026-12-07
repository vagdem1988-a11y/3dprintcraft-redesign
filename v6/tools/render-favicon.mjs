// Bakes the 3D spinning favicon from the official logo.   npm run favicon
//
//   1. Cuts the round badge out of assets/img/3dprintcraft-logo.png (blue ring + white face only;
//      the dark outer ring and background are dropped). The badge is slightly off-centre and
//      squashed in that image, so its measured box is stretched back to a true circle.
//   2. Builds it as a 3D coin in Three.js and renders one GSAP-eased turn as frames.
//   3. Writes:
//        favicon.png                       48×48 still (front face), transparent corners
//        assets/img/favicon-spin.png       strip of FRAMES × 64 px frames, read by src/js/lib/favicon-spin.js
//        assets/img/apple-touch-icon.png   180×180 on Stone (iOS fills transparency with black)
//        assets/img/logo-badge-{96,192}.webp  header / footer / share-image logo, transparent
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import sharp from 'sharp';
import { chromium } from 'playwright';
import { startServer } from './lib/server.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'test-results/favicon');
fs.mkdirSync(OUT, { recursive: true });

// Outer edge of the blue ring in the 900×900 logo, measured from its pixels (blue = b>140, r<90).
const BADGE = { left: 120, top: 137, width: 767, height: 744 };
const FRAMES = 24, FRAME = 64, EASE = 'power3.inOut';

// 1. Badge → 1024² square with a circular alpha mask (anti-aliased over one pixel).
const S = 1024;
const { data } = await sharp(path.join(ROOT, 'assets/img/3dprintcraft-logo.png'))
  .extract(BADGE).resize(S, S, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2);
  data[(y * S + x) * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, S / 2 - d)));
}
await sharp(data, { raw: { width: S, height: S, channels: 4 } }).png().toFile(path.join(OUT, 'disc.png'));

// 2. Render in a real browser with the site's own Three.js and GSAP.
await esbuild.build({ entryPoints: [path.join(ROOT, 'tools/favicon-entry.js')], bundle: true, format: 'esm', outfile: path.join(OUT, 'bake.js'), logLevel: 'warning' });
fs.writeFileSync(path.join(OUT, 'bake.html'), '<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{margin:0;background:transparent}</style></head><body><script type="module" src="bake.js"></script></body></html>');

const server = await startServer(ROOT);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const png = url => Buffer.from(url.split(',')[1], 'base64');
try {
  const tab = await (await browser.newContext({ viewport: { width: 600, height: 600 } })).newPage();
  const errors = [];
  tab.on('pageerror', e => errors.push(e.message));
  await tab.goto(`${server.url}/test-results/favicon/bake.html`);
  await tab.waitForFunction(() => typeof window.bakeCoin === 'function');
  const bake = opts => tab.evaluate(o => window.bakeCoin(o), { disc: 'disc.png', ease: EASE, ...opts });

  // Frames are rendered at 2× and downscaled, which smooths the edges.
  const spin = await bake({ size: FRAME * 2, frames: FRAMES });
  const tiles = await Promise.all(spin.map(u => sharp(png(u)).resize(FRAME, FRAME).png().toBuffer()));
  await sharp({ create: { width: FRAME * FRAMES, height: FRAME, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(tiles.map((input, i) => ({ input, left: i * FRAME, top: 0 })))
    .png({ compressionLevel: 9, palette: true }).toFile(path.join(ROOT, 'assets/img/favicon-spin.png'));

  const [still] = await bake({ size: 384, frames: 1 });
  await sharp(png(still)).resize(48, 48).png().toFile(path.join(ROOT, 'favicon.png'));
  await sharp(png(still)).resize(156, 156)
    .extend({ top: 12, bottom: 12, left: 12, right: 12, background: '#F1F0EA' })
    .flatten({ background: '#F1F0EA' }).png().toFile(path.join(ROOT, 'assets/img/apple-touch-icon.png'));
  // The same badge for the header and footer logo (shown at 44–48 px; 96 and 192 cover 2× and 4× screens).
  for (const w of [96, 192]) await sharp(png(still)).resize(w, w).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(ROOT, `assets/img/logo-badge-${w}.webp`));
  await sharp(png(still)).png().toFile(path.join(OUT, 'still-384.png')); // for review only

  if (errors.length) { errors.forEach(e => console.log('✗ ' + e)); process.exitCode = 1; }
  const kb = f => Math.round(fs.statSync(path.join(ROOT, f)).size / 102.4) / 10;
  console.log(`favicon: ${FRAMES} frames × ${FRAME}px, ease ${EASE}\n  favicon-spin.png ${kb('assets/img/favicon-spin.png')} KB · favicon.png ${kb('favicon.png')} KB · apple-touch-icon.png ${kb('assets/img/apple-touch-icon.png')} KB`);
} finally {
  await browser.close();
  await server.close();
}
