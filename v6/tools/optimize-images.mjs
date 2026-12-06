// Turns every source photo in assets/img/src/** into WebP copies the site actually serves.
//
//   assets/img/src/work/09-nomik-keychain.jpg  ->  assets/img/photos/09-nomik-keychain-{640,1200,1800}.webp
//
// Why three widths: phones get 640, laptops 1200, large or high-density screens 1800,
// chosen by the browser through srcset. Sources stay untouched so this can be re-run.
// Only re-encodes when the source is newer than the output, so a second run is fast.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'assets/img/src');
const OUT = path.join(ROOT, 'assets/img/photos');
const WIDTHS = [640, 1200, 1800];
fs.mkdirSync(OUT, { recursive: true });

const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : /\.(jpe?g|png)$/i.test(e.name) ? [path.join(dir, e.name)] : []);

const manifest = {};
let made = 0;
for (const file of walk(SRC)) {
  const base = path.basename(file).replace(/\.(jpe?g|png)$/i, '');
  const meta = await sharp(file).metadata();
  const srcTime = fs.statSync(file).mtimeMs;
  manifest[base] = { w: meta.width, h: meta.height, widths: [] };
  for (const w of WIDTHS) {
    if (w > meta.width && w !== WIDTHS[0]) continue; // never upscale
    const target = path.join(OUT, `${base}-${w}.webp`);
    manifest[base].widths.push(w);
    if (fs.existsSync(target) && fs.statSync(target).mtimeMs > srcTime) continue;
    await sharp(file).rotate().resize({ width: Math.min(w, meta.width) }).webp({ quality: 74, effort: 5 }).toFile(target);
    made++;
  }
}

// Logo: the owner's medallion PNG, resized only. Never redrawn.
const logoSrc = path.join(ROOT, 'assets/img/3dprintcraft-logo.png');
for (const w of [96, 192, 512]) {
  await sharp(logoSrc).resize(w, w).webp({ quality: 86 }).toFile(path.join(ROOT, `assets/img/logo-${w}.webp`));
}
await sharp(logoSrc).resize(180, 180).png().toFile(path.join(ROOT, 'assets/img/apple-touch-icon.png'));
await sharp(logoSrc).resize(48, 48).png().toFile(path.join(ROOT, 'favicon.png'));

fs.writeFileSync(path.join(ROOT, 'data/image-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`images: ${Object.keys(manifest).length} sources, ${made} WebP files written`);
