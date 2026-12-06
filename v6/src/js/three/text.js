// Real 3D letters, cut from the fonts converted by tools/make-typefaces.mjs.
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { siteUrl } from '../lib/env.js';

export const FONTS = {
  'inter-tight': { label: 'Geometric', css: "'Inter Tight', sans-serif", note: 'Καθαρή, έντονη, σύγχρονη' },
  comfortaa: { label: 'Rounded', css: "'Comfortaa', sans-serif", note: 'Στρογγυλή, φιλική' },
  literata: { label: 'Serif', css: "'Literata', serif", note: 'Κλασική, με πατούρες' },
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
  for (const ch of text) (glyphs[ch] ? (ok += ch) : (rejected += ch));
  return { ok, rejected };
}

/**
 * Glyph outlines as flat shapes, centred on the origin.
 * Returns { shapes, width, height } in world units.
 */
export function textShapes(font, text, size) {
  const shapes = font.generateShapes(text || ' ', size);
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

/** Raised letters. */
export function extrudeText(shapes, depth, curveSegments = 5) {
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth, curveSegments, bevelEnabled: true,
    bevelThickness: depth * 0.18, bevelSize: depth * 0.12, bevelSegments: 2,
  });
  g.computeVertexNormals();
  return g;
}

/**
 * The "contour" base behind a name keychain: every glyph filled in (holes removed)
 * and grown outwards by `offset`, so the letters merge into one solid silhouette —
 * the same two-layer build as the studio's ZETA keychain.
 */
export function contourBase(shapes, depth, offset) {
  const solids = shapes.map(s => new THREE.Shape(s.getPoints(6)));
  const g = new THREE.ExtrudeGeometry(solids, {
    depth, curveSegments: 4, bevelEnabled: true,
    bevelThickness: depth * 0.15, bevelSize: offset * 0.2, bevelOffset: offset * 0.8, bevelSegments: 1,
  });
  g.computeVertexNormals();
  return g;
}
