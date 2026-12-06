// Throwaway: builds one labelled contact sheet of every source photo so they can be judged at a glance.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const dirs = process.argv.slice(2, -1);
const out = process.argv.at(-1);
const files = dirs.flatMap(d => fs.readdirSync(d).filter(f => /\.(jpe?g|webp|png)$/i.test(f)).map(f => path.join(d, f)));
const W = 220, H = 165, COLS = 8;
const rows = Math.ceil(files.length / COLS);
const tiles = await Promise.all(files.map(async (f, i) => {
  const img = await sharp(f).resize(W, H, { fit: "contain", background: "#F1F0EA" }).toBuffer();
  const label = Buffer.from(`<svg width="${W}" height="22"><rect width="${W}" height="22" fill="#000" fill-opacity=".75"/><text x="4" y="15" font-size="12" font-family="sans-serif" fill="#fff">${i} ${path.basename(f).slice(0, 30)}</text></svg>`);
  return [{ input: img, left: (i % COLS) * W, top: Math.floor(i / COLS) * H }, { input: label, left: (i % COLS) * W, top: Math.floor(i / COLS) * H }];
}));
await sharp({ create: { width: W * COLS, height: H * rows, channels: 3, background: '#F1F0EA' } }).composite(tiles.flat()).jpeg({ quality: 70 }).toFile(out);
console.log(files.length, 'files ->', out);
