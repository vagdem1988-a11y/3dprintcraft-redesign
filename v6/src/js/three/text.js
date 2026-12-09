// Real 3D letters, cut from the fonts converted by tools/make-typefaces.mjs.
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { siteUrl } from '../lib/env.js';

export const FONTS = {
  'inter-tight': { label: 'Γεωμετρική', css: "'Inter Tight', sans-serif", note: 'Καθαρή, έντονη, σύγχρονη' },
  comfortaa: { label: 'Στρογγυλεμένη', css: "'Comfortaa', sans-serif", note: 'Στρογγυλή, φιλική' },
  literata: { label: 'Με πατούρες', css: "'Literata', serif", note: 'Κλασική, με πατούρες' },
};

const loader = new FontLoader();
const loading = new Map();
export function loadFont(id = 'inter-tight') {
  if (!FONTS[id]) id = 'inter-tight';
  if (!loading.has(id)) {
    loading.set(id, fetch(siteUrl(`assets/fonts/typeface/${id}.json`))
      .then(r => { if (!r.ok) throw new Error(`font ${id}: ${r.status}`); return r.json(); })
      .then(json => loader.parse(json)));
  }
  return loading.get(id);
}

/** Characters the 3D fonts can actually cut. Anything else is dropped, and the UI says so. */
export function supportedText(font, text) {
  const glyphs = font.data.glyphs;
  let ok = '', rejected = '';
  // '\n' is a line break, not a glyph: kept for two-line names (only the hero uses one).
  for (const ch of text) (glyphs[ch] || ch === '\n' ? (ok += ch) : (rejected += ch));
  return { ok, rejected };
}

/**
 * Glyph outlines as flat shapes, centred on the origin.
 * Returns { shapes, width, height } in world units.
 */
export function textShapes(font, text, size) {
  // Several lines ("3D PRINT\nCRAFT"): cut each on its own, centre it, and stack them, because
  // Three.js left-aligns the lines it cuts together.
  const lines = (text || ' ').split('\n');
  const shapes = lines.flatMap((line, i) => {
    const own = font.generateShapes(line || ' ', size);
    if (lines.length === 1) return own;
    const b = new THREE.Box2();
    own.forEach(s => s.getPoints(4).forEach(p => b.expandByPoint(p)));
    const m = new THREE.Matrix3().makeTranslation(b.isEmpty() ? 0 : -(b.min.x + b.max.x) / 2, -i * size * 0.98);
    // Tight on purpose: the base outline (mergedOutline) traces ONE outer edge, so the lines'
    // margins must overlap and fuse into one piece. At 1.18 «CRAFT» got no base under it.
    return own.map(s => {
      const n = new THREE.Shape(s.getPoints(8).map(p => p.applyMatrix3(m)));
      n.holes = s.holes.map(h => new THREE.Path(h.getPoints(8).map(p => p.applyMatrix3(m))));
      return n;
    });
  });
  const box = new THREE.Box2();
  shapes.forEach(s => s.getPoints(4).forEach(p => box.expandByPoint(p)));
  if (box.isEmpty()) box.set(new THREE.Vector2(0, 0), new THREE.Vector2(0, 0));
  const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2;
  const m = new THREE.Matrix3().makeTranslation(-cx, -cy);
  const moved = shapes.map(s => {
    const n = new THREE.Shape(s.getPoints(8).map(p => p.applyMatrix3(m)));
    n.holes = s.holes.map(h => new THREE.Path(h.getPoints(8).map(p => p.applyMatrix3(m))));
    return n;
  });
  return { shapes: moved, width: box.max.x - box.min.x, height: box.max.y - box.min.y };
}

/** Raised letters, with softly rounded top edges (as a 0.4 mm nozzle actually prints them). */
export function extrudeText(shapes, depth, curveSegments = 5) {
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth, curveSegments, bevelEnabled: true,
    bevelThickness: depth * 0.3, bevelSize: depth * 0.16, bevelSegments: 4,
  });
  g.computeVertexNormals();
  return g;
}

/* ---------- One-piece contour outline ----------
 * A real name keychain has ONE base that hugs every letter, with rounded corners — not a
 * separate grown outline per glyph (that left seams and a blocky silhouette). We get it the
 * way a slicer would see it: rasterise the filled glyphs, grow them with a round-jointed
 * stroke (which merges them and rounds every corner), trace the outer edge of the blob
 * (Moore-neighbour tracing), and smooth the pixel steps away.                              */
const PX = 160; // raster pixels per world unit (1 unit = 25 mm → ~0.16 mm per pixel)
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // clockwise, y down

function traceOuter(mask, w, h) {
  let start = -1;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { start = i; break; }
  if (start < 0) return [];
  const fg = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  let x = start % w, y = (start / w) | 0;
  const sx = x, sy = y;
  let back = 4; // we entered the start pixel from its left (scan order), so "west" is background
  const pts = [[x, y]];
  for (let guard = 0; guard < w * h * 2; guard++) {
    let found = false;
    for (let i = 1; i <= 8; i++) {
      const d = (back + i) % 8;
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (fg(nx, ny)) {
        // New backtrack: the background cell checked just before, seen from the new pixel.
        const pd = (d + 7) % 8;
        const bx = x + DIRS[pd][0] - nx, by = y + DIRS[pd][1] - ny;
        back = DIRS.findIndex(([a, b]) => a === bx && b === by);
        x = nx; y = ny; found = true;
        break;
      }
    }
    if (!found || (x === sx && y === sy)) break;
    pts.push([x, y]);
  }
  return pts;
}

function smoothLoop(pts, radius = 4, step = 3) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i += step) {
    let ax = 0, ay = 0;
    for (let k = -radius; k <= radius; k++) { const p = pts[(i + k + n) % n]; ax += p[0]; ay += p[1]; }
    out.push([ax / (2 * radius + 1), ay / (2 * radius + 1)]);
  }
  return out;
}

/**
 * One merged, rounded outline around `shapes` (holes ignored) grown by `offset`,
 * plus optional extra discs (e.g. the ring tab). Returns a THREE.Shape in world units.
 */
export function mergedOutline(shapes, offset, discs = []) {
  const box = new THREE.Box2();
  shapes.forEach(s => s.getPoints(6).forEach(p => box.expandByPoint(p)));
  discs.forEach(d => { box.expandByPoint(new THREE.Vector2(d.x - d.r, d.y - d.r)); box.expandByPoint(new THREE.Vector2(d.x + d.r, d.y + d.r)); });
  const pad = offset + 0.05;
  box.min.subScalar(pad); box.max.addScalar(pad);
  const w = Math.ceil((box.max.x - box.min.x) * PX), h = Math.ceil((box.max.y - box.min.y) * PX);
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = cv.getContext('2d', { willReadFrequently: true });
  const toPx = p => [(p.x - box.min.x) * PX, (box.max.y - p.y) * PX];
  c.fillStyle = c.strokeStyle = '#000';
  c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = offset * 2 * PX;
  for (const s of shapes) {
    const pts = s.getPoints(6);
    c.beginPath();
    pts.forEach((p, i) => { const [px, py] = toPx(p); i ? c.lineTo(px, py) : c.moveTo(px, py); });
    c.closePath(); c.fill(); c.stroke();
  }
  for (const d of discs) { const [px, py] = toPx(d); c.beginPath(); c.arc(px, py, d.r * PX, 0, Math.PI * 2); c.fill(); }
  // Soften: blur, then cut at 50 %. Convex corners round off further and the small notches
  // between letters fill in, giving the smooth "bubble" outline of a real contour keychain.
  // (Browsers without canvas filters simply skip this and keep the stroke-rounded outline.)
  let src = c;
  if ('filter' in c) {
    const cv2 = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const c2 = cv2.getContext('2d', { willReadFrequently: true });
    c2.filter = `blur(${Math.max(1, offset * 0.55 * PX).toFixed(1)}px)`;
    c2.drawImage(cv, 0, 0);
    src = c2;
  }
  const data = src.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  const loop = smoothLoop(traceOuter(mask, w, h));
  return new THREE.Shape(loop.map(([px, py]) => new THREE.Vector2(box.min.x + px / PX, box.max.y - py / PX)));
}

/**
 * The "contour" base behind a name keychain: one piece hugging every letter (and any extra
 * discs, such as the ring tab), with rounded corners and rounded top and bottom edges.
 * `holes` are circles cut through it (the ring hole). Same two-layer build as the ZETA keychain.
 */
export function contourBase(shapes, depth, offset, { discs = [], holes = [] } = {}) {
  const outline = mergedOutline(shapes, offset, discs);
  holes.forEach(hl => outline.holes.push(new THREE.Path().absarc(hl.x, hl.y, hl.r, 0, Math.PI * 2, true)));
  const bevel = Math.min(depth * 0.4, offset * 0.45);
  const g = new THREE.ExtrudeGeometry(outline, {
    depth: Math.max(0.001, depth - bevel * 2), curveSegments: 24, bevelEnabled: true,
    bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5,
  });
  g.translate(0, 0, bevel); // keep the base's back face at z = 0, as before
  g.computeVertexNormals();
  return g;
}
