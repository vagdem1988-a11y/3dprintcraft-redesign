// The tab icon turns once, now and then. The 3D coin was rendered ahead of time with Three.js
// (tools/render-favicon.mjs) into one strip of frames, so the browser downloads one 34 KB image
// instead of the 3D engine. Each frame is copied to a small canvas and set as the favicon.
// Works in Chrome, Edge and Firefox; Safari keeps the still favicon.png, which is frame 0.
import { siteUrl, reducedMotion } from './env.js';

const FRAMES = 24, SIZE = 64;   // must match tools/render-favicon.mjs
const FRAME_MS = 45;            // ≈ 1.1 s per turn; the easing is baked into the frames
const EVERY_MS = 12000;         // pause between turns
const FIRST_MS = 3000;          // first turn shortly after the page settles

export function startFaviconSpin() {
  const link = document.querySelector('link[rel="icon"]');
  if (!link || reducedMotion()) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const still = link.href;
  const sheet = new Image();
  sheet.decoding = 'async';
  sheet.src = siteUrl('assets/img/favicon-spin.png').href;

  let timer = 0;
  const turn = (i = 0) => {
    if (i >= FRAMES) { link.href = still; schedule(EVERY_MS); return; }
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(sheet, i * SIZE, 0, SIZE, SIZE, 0, 0, SIZE, SIZE);
    link.href = canvas.toDataURL('image/png');
    timer = setTimeout(() => turn(i + 1), FRAME_MS);
  };
  // Background tabs throttle timers to about once a second, which would turn the spin into a
  // slideshow, so turns only run while the tab is in front.
  const schedule = ms => { clearTimeout(timer); if (!document.hidden) timer = setTimeout(() => turn(0), ms); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearTimeout(timer); link.href = still; } else schedule(FIRST_MS);
  });
  sheet.addEventListener('load', () => schedule(FIRST_MS), { once: true });
}
