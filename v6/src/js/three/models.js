// Procedural product models.
//
// Scale: 1 world unit = 25 mm, so every model reports a real-world size.
// Status: these are code-built PREVIEWS of each product type — proportions follow the
// studio's photos where they exist, but none of them is a CAD file or a print-ready mesh.
//
// Every factory returns:
//   group   — THREE.Group, centred, resting with its lowest point at y = 0 when `stand` is true
//   parts   — [{ object, explode: Vector3, label }] for the exploded view
//   roles   — { base: [materials], letters: [...], accent: [...] } so pages can recolour live
//   sizeMm  — { w, h, d } approximate printed size
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ownFilament, filament } from './materials.js';
import { loadFont, supportedText, textShapes, extrudeText, contourBase } from './text.js';

export const UNIT_MM = 25;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function mats(o, clip) {
  const make = id => ownFilament(id, { clip });
  return { base: make(o.base), letters: make(o.letters || 'stone'), accent: make(o.accent || 'cobalt') };
}
function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function extrude(shape, depth, bevel = 0.02, curveSegments = 24) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments });
}
async function safeText(fontId, text, fallback) {
  const font = await loadFont(fontId);
  const { ok, rejected } = supportedText(font, (text || '').trim());
  return { font, text: ok.trim() || fallback, rejected };
}
function sizeOf(group) {
  const b = new THREE.Box3().setFromObject(group), s = b.getSize(V());
  return { w: Math.round(s.x * UNIT_MM), h: Math.round(s.y * UNIT_MM), d: Math.round(s.z * UNIT_MM) };
}
/** Centre in X/Z and sit on y = 0 (when standing) or centre fully. */
function settle(group, stand) {
  const b = new THREE.Box3().setFromObject(group), c = b.getCenter(V());
  group.children.forEach(ch => { ch.position.x -= c.x; ch.position.z -= c.z; ch.position.y -= stand ? b.min.y : c.y; });
}

/* ---------- 1. Personalized keychain (contour base + raised letters + split ring) ---------- */
async function keychain(o, clip) {
  const { font, text, rejected } = await safeText(o.font, o.text, 'ΙΔΕΑ');
  const k = o.scale || 1;
  const size = 0.62 * k;
  const { shapes, width } = textShapes(font, text, size);
  const m = mats(o, clip);
  const baseD = 0.1, letterD = 0.065, offset = 0.1 * k;

  // ONE printed base: the outline hugs every letter AND the ring tab, rounded everywhere,
  // with the ring hole cut through the same piece (like the studio's ZETA keychain).
  const tabR = 0.17 * k, holeR = 0.075 * k, tabX = -width / 2 - tabR * 0.55;
  const inner = new THREE.Group();
  const base = mesh(contourBase(shapes, baseD, offset, { discs: [{ x: tabX, y: 0, r: tabR }], holes: [{ x: tabX, y: 0, r: holeR }] }), m.base);
  const letters = mesh(extrudeText(shapes, letterD), m.letters);
  letters.position.z = baseD + 0.004;
  const ringR = 0.27 * k;
  const ring = mesh(new THREE.TorusGeometry(ringR, 0.022 * k, 10, 64), ownFilament('metal', { finish: 'metal' }));
  ring.rotation.set(Math.PI / 2, 0.35, 0);
  // Thread the ring THROUGH the hole: find where the tilted ring's wire crosses the keychain
  // (its local point at angle 0, where the wire runs straight through the base) and move the
  // ring so that point sits in the hole, resting slightly against the hole's outer edge.
  const crossing = new THREE.Vector3(ringR, 0, 0).applyEuler(ring.rotation);
  ring.position.set(tabX - holeR * 0.3, 0, baseD / 2).sub(crossing);

  inner.add(base, letters, ring);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, false);
  return {
    group, text, rejected,
    parts: [
      { object: base, explode: V(0, 0, -0.25), label: 'Βάση · 2,5 mm' },
      { object: letters, explode: V(0, 0, 0.55), label: 'Γράμματα · 1,6 mm' },
      { object: ring, explode: V(-0.45, 0, 0.9), label: 'Μεταλλικός κρίκος' },
    ],
    roles: { base: [m.base], letters: [m.letters] },
    sizeMm: sizeOf(group),
  };
}

/* ---------- 2. Layered crest (shield, three layers) ---------- */
function shieldShape(s = 1) {
  const sh = new THREE.Shape();
  sh.moveTo(-0.8 * s, 0.7 * s);
  sh.quadraticCurveTo(0, 0.86 * s, 0.8 * s, 0.7 * s);
  sh.lineTo(0.76 * s, -0.2 * s);
  sh.quadraticCurveTo(0.62 * s, -0.78 * s, 0, -1.08 * s);
  sh.quadraticCurveTo(-0.62 * s, -0.78 * s, -0.76 * s, -0.2 * s);
  sh.closePath();
  return sh;
}
async function crest(o, clip) {
  let subRejected = '';
  const { font, text, rejected: rej1 } = await safeText(o.font, o.text, 'Κ·Μ');
  const m = mats(o, clip);
  const S = 1.25 * (o.scale || 1);
  const inner = new THREE.Group();
  const back = mesh(extrude(shieldShape(S), 0.08, 0.025), m.base);
  const body = mesh(extrude(shieldShape(S * 0.86), 0.06, 0.02), m.accent);
  body.position.set(0, -0.03 * S, 0.1);
  const loopShape = new THREE.Shape().absarc(0, 0, 0.16 * S, 0, Math.PI * 2, false);
  loopShape.holes.push(new THREE.Path().absarc(0, 0, 0.08 * S, 0, Math.PI * 2, true));
  const loop = mesh(extrude(loopShape, 0.08, 0.015, 32), m.base);
  loop.position.set(0, 0.9 * S, 0);
  const t = textShapes(font, text, 0.4 * S * Math.min(1, 3.2 / Math.max(3, [...text].length)));
  const letters = mesh(extrudeText(t.shapes, 0.05), m.letters);
  letters.position.set(0, 0.05 * S, 0.2);
  inner.add(back, body, loop, letters);
  let sub;
  if (o.subline) {
    const { font: f2, text: st, rejected: rej2 } = await safeText(o.font, o.subline, ''); subRejected = rej2;
    if (st) {
      const s2 = textShapes(f2, st.toUpperCase(), 0.11 * S);
      sub = mesh(extrudeText(s2.shapes, 0.03), m.letters);
      sub.position.set(0, -0.42 * S, 0.2);
      inner.add(sub);
    }
  }
  const group = new THREE.Group(); group.add(inner);
  settle(inner, false);
  return {
    group, text, rejected: [...new Set(rej1 + subRejected)].join(''),
    parts: [
      { object: back, explode: V(0, 0, -0.35), label: 'Στρώση 1 · περίγραμμα' },
      { object: loop, explode: V(0, 0.1, -0.35), label: 'Στρώση 1' },
      { object: body, explode: V(0, 0, 0.15), label: 'Στρώση 2 · σώμα' },
      { object: letters, explode: V(0, 0, 0.6), label: 'Στρώση 3 · αρχικά' },
      ...(sub ? [{ object: sub, explode: V(0, 0, 0.6), label: 'Στρώση 3' }] : []),
    ],
    roles: { base: [m.base], accent: [m.accent], letters: [m.letters] },
    sizeMm: sizeOf(group),
  };
}

/* ---------- 3. Orbit desk sign ---------- */
async function desk(o, clip) {
  let subRejected = '';
  const { font, text, rejected: rej1 } = await safeText(o.font, o.text, 'ΕΛΕΝΗ');
  const m = mats(o, clip);
  const k = o.scale || 1;
  const t = textShapes(font, text, 0.42 * k);
  const W = Math.max(2.2 * k, t.width + 0.8 * k), H = 1.05 * k;
  const face = new THREE.Group();
  const plate = mesh(extrude(roundedRectShape(W, H, 0.12 * k), 0.12, 0.025), m.base);
  const orbit = mesh(new THREE.TorusGeometry(0.5, 0.022, 10, 120), m.accent);
  orbit.scale.set((W * 0.46) / 0.5, (H * 0.41) / 0.5, 1); // wide enough to clear cap height
  orbit.rotation.z = -0.12;
  orbit.position.set(0, 0.04 * k, 0.16);
  const letters = mesh(extrudeText(t.shapes, 0.06), m.letters);
  letters.position.set(0, 0.06 * k, 0.15);
  face.add(plate, orbit, letters);
  let sub;
  if (o.subline) {
    const { font: f2, text: st, rejected: rej2 } = await safeText(o.font, o.subline, ''); subRejected = rej2;
    if (st) {
      const s2 = textShapes(f2, st.toUpperCase(), 0.12 * k);
      sub = mesh(extrudeText(s2.shapes, 0.03), m.accent);
      sub.position.set(0, -0.33 * k, 0.15);
      face.add(sub);
    }
  }
  face.rotation.x = -0.17; // leans back ~10°
  face.position.y = H / 2 + 0.06;
  const foot = mesh(new RoundedBoxGeometry(W * 0.92, 0.1, 0.62 * k, 3, 0.03), m.base);
  foot.position.set(0, 0.05, -0.12);
  const inner = new THREE.Group(); inner.add(face, foot);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group, text, rejected: [...new Set(rej1 + subRejected)].join(''),
    parts: [
      { object: foot, explode: V(0, -0.35, 0), label: 'Βάση' },
      { object: plate, explode: V(0, 0, -0.2), label: 'Πλάκα' },
      { object: orbit, explode: V(0, 0, 0.45), label: 'Τροχιά' },
      { object: letters, explode: V(0, 0, 0.75), label: 'Όνομα' },
      ...(sub ? [{ object: sub, explode: V(0, 0, 0.75), label: 'Δεύτερη γραμμή' }] : []),
    ],
    roles: { base: [m.base], accent: [m.accent], letters: [m.letters] },
    sizeMm: sizeOf(group),
  };
}

/* ---------- 4. Architectural arch ---------- */
async function arch(o, clip) {
  let subRejected = '';
  const { font, text, rejected: rej1 } = await safeText(o.font, o.text, 'ΣΠΙΤΙ');
  const m = mats(o, clip);
  const k = o.scale || 1, R = 0.98 * k, r = 0.72 * k, legs = 0.75 * k;
  const outer = new THREE.Shape();
  outer.moveTo(-R, -legs); outer.lineTo(-R, 0); outer.absarc(0, 0, R, Math.PI, 0, true); outer.lineTo(R, -legs); outer.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-r, -legs + 0.18 * k); hole.lineTo(-r, 0); hole.absarc(0, 0, r, Math.PI, 0, true); hole.lineTo(r, -legs + 0.18 * k); hole.closePath();
  outer.holes.push(hole);
  const frame = mesh(extrude(outer, 0.14, 0.025, 48), m.base);
  const trimShape = new THREE.Shape();
  trimShape.moveTo(-r - 0.07 * k, 0); trimShape.absarc(0, 0, r + 0.07 * k, Math.PI, 0, true);
  trimShape.lineTo(r, 0); trimShape.absarc(0, 0, r, 0, Math.PI, false); trimShape.closePath();
  const trim = mesh(extrude(trimShape, 0.04, 0.01, 48), m.accent);
  trim.position.z = 0.17;
  const t = textShapes(font, text, 0.3 * k * Math.min(1, 6 / Math.max(6, [...text].length)));
  const panelW = Math.max(1.3 * k, t.width + 0.4 * k), panelH = 0.5 * k;
  const panel = mesh(extrude(roundedRectShape(panelW, panelH, 0.08 * k), 0.06, 0.015), m.accent);
  panel.position.set(0, -legs + 0.05 * k, 0.17);
  const letters = mesh(extrudeText(t.shapes, 0.04), m.letters);
  letters.position.set(0, -legs + 0.09 * k, 0.25);
  const inner = new THREE.Group(); inner.add(frame, trim, panel, letters);
  let sub;
  if (o.subline) {
    const { font: f2, text: st, rejected: rej2 } = await safeText(o.font, o.subline, ''); subRejected = rej2;
    if (st) {
      const s2 = textShapes(f2, st.toUpperCase(), 0.09 * k);
      sub = mesh(extrudeText(s2.shapes, 0.025), m.letters);
      sub.position.set(0, -legs - 0.11 * k, 0.25);
      inner.add(sub);
    }
  }
  const group = new THREE.Group(); group.add(inner);
  settle(inner, false);
  return {
    group, text, rejected: [...new Set(rej1 + subRejected)].join(''),
    parts: [
      { object: frame, explode: V(0, 0, -0.3), label: 'Πλαίσιο' },
      { object: trim, explode: V(0, 0.2, 0.3), label: 'Εσωτερικό τόξο' },
      { object: panel, explode: V(0, -0.15, 0.35), label: 'Πάνελ' },
      { object: letters, explode: V(0, -0.15, 0.7), label: 'Όνομα' },
      ...(sub ? [{ object: sub, explode: V(0, -0.15, 0.7), label: 'Δεύτερη γραμμή' }] : []),
    ],
    roles: { base: [m.base], accent: [m.accent], letters: [m.letters] },
    sizeMm: sizeOf(group),
  };
}

/* ---------- 5. Coaster set with holder (LatheGeometry holder) ---------- */
async function coaster(o, clip) {
  const m = mats({ base: o.base, accent: o.accent || 'black' }, clip);
  const R = 1.9; // 95 mm diameter / 25
  const r = R / 2;
  const profile = [V(0, 0), V(r + 0.1, 0), V(r + 0.12, 0.02), V(r + 0.12, 0.42), V(r + 0.07, 0.44), V(r + 0.05, 0.42), V(r + 0.05, 0.08), V(0, 0.08)]
    .map(p => new THREE.Vector2(p.x, p.y));
  const holderGeo = new THREE.LatheGeometry(profile, 96);
  const holder = mesh(holderGeo, m.accent);
  // Front cut-out so the coasters can be pulled: a darker band reads as the opening in silhouette.
  const inner = new THREE.Group(); inner.add(holder);
  const discs = [];
  for (let i = 0; i < 4; i++) {
    const d = mesh(new THREE.CylinderGeometry(r, r, 0.07, 96), m.base);
    d.position.y = 0.12 + i * 0.075;
    inner.add(d); discs.push(d);
  }
  // Top coaster pattern: concentric raised rings and petals — a generic motif, not a client's artwork.
  const motif = new THREE.Group();
  [[0.22, 0.27], [0.52, 0.56], [0.74, 0.77]].forEach(([a, b]) => {
    const s = new THREE.Shape().absarc(0, 0, b, 0, Math.PI * 2, false);
    s.holes.push(new THREE.Path().absarc(0, 0, a, 0, Math.PI * 2, true));
    motif.add(mesh(extrude(s, 0.02, 0, 64), m.accent));
  });
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Shape(); p.moveTo(0, 0.3); p.quadraticCurveTo(0.08, 0.41, 0, 0.5); p.quadraticCurveTo(-0.08, 0.41, 0, 0.3);
    const petal = mesh(extrude(p, 0.02, 0, 12), m.accent); petal.rotation.z = (i / 8) * Math.PI * 2; motif.add(petal);
  }
  motif.rotation.x = -Math.PI / 2;
  motif.position.y = discs[3].position.y + 0.036;
  inner.add(motif);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group,
    parts: [
      { object: holder, explode: V(0, -0.5, 0), label: 'Βάση' },
      ...discs.map((d, i) => ({ object: d, explode: V(0, 0.25 * (i + 1), 0), label: `Σουβέρ ${i + 1}` })),
      { object: motif, explode: V(0, 1.3, 0), label: 'Ανάγλυφο σχέδιο' },
    ],
    roles: { base: [m.base], accent: [m.accent] },
    sizeMm: sizeOf(group),
  };
}

/* ---------- 6. Pendant lamp (LatheGeometry with printed ribs) ---------- */
async function pendant(o, clip) {
  const shade = ownFilament(o.base || 'translucent', { finish: 'glow', clip });
  const pts = [];
  const H = 2.2, N = 160;
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = t * H;
    // Bell profile, plus fine horizontal ribs: the printed layers that make the light pattern.
    const r = 0.18 + 1.05 * Math.pow(1 - t, 1.35) * (0.55 + 0.45 * Math.sin(t * Math.PI * 0.9)) + 0.012 * Math.sin(t * N * 1.1);
    pts.push(new THREE.Vector2(r, y));
  }
  const lamp = mesh(new THREE.LatheGeometry(pts, 128), shade, { cast: false });
  const canopy = mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 48), filament('graphite'));
  canopy.position.y = H + 1.15;
  const cord = mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 8), filament('black'));
  cord.position.y = H + 0.55;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff1d6 }));
  bulb.position.y = 0.55;
  const light = new THREE.PointLight(0xffc98a, 2.2, 6, 1.6);
  light.position.y = 0.5;
  const inner = new THREE.Group(); inner.add(lamp, canopy, cord, bulb, light);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group,
    parts: [
      { object: lamp, explode: V(0, -0.4, 0), label: 'Καπέλο · σπιράλ εκτύπωση' },
      { object: bulb, explode: V(0, 0.2, 0), label: 'Λάμπα LED' },
      { object: canopy, explode: V(0, 0.5, 0), label: 'Ροζέτα' },
    ],
    roles: { base: [shade] },
    light, sizeMm: sizeOf(group),
  };
}

/* ---------- 7. Lithophane lamp (cylinder, displaced by a pattern) ---------- */
async function lithophane(o, clip) {
  const R = 0.9, H = 1.9, seg = 160, rows = 90;
  const geo = new THREE.CylinderGeometry(R, R, H, seg, rows, true);
  const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
  const dark = new THREE.Color('#6b5a45'), lit = new THREE.Color('#ffe3b8');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x), v = (y + H / 2) / H;
    // An abstract skyline of hills and a sun — deterministic, so every visit looks the same.
    const ridge = 0.45 + 0.12 * Math.sin(a * 3) + 0.06 * Math.sin(a * 7 + 1.3);
    const sun = Math.max(0, 1 - Math.hypot((a - 0.6) * 1.2, (v - 0.72) * 4) * 2.2);
    let thin = v > ridge ? 0.85 : 0.25 + 0.2 * Math.sin(a * 11) * Math.sin(v * 9);
    thin = Math.min(1, thin + sun);
    const k = 1 + (1 - thin) * 0.025; // thicker wall = pushed outwards = darker
    pos.setXYZ(i, x * k, y, z * k);
    const c = dark.clone().lerp(lit, thin);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const shellMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0xffb36b, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  if (clip) shellMat.clippingPlanes = clip;
  const shell = mesh(geo, shellMat, { cast: false });
  shell.position.y = H / 2 + 0.3;
  const m = mats({ base: o.accent || 'graphite' }, clip);
  const base = mesh(new THREE.CylinderGeometry(R + 0.08, R + 0.14, 0.3, 96), m.base);
  base.position.y = 0.15;
  const cap = mesh(new THREE.TorusGeometry(R + 0.02, 0.04, 10, 96), m.base);
  cap.rotation.x = Math.PI / 2; cap.position.y = H + 0.3;
  const light = new THREE.PointLight(0xffc98a, 2.5, 5, 1.5);
  light.position.y = H / 2 + 0.3;
  const inner = new THREE.Group(); inner.add(shell, base, cap, light);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group,
    parts: [
      { object: base, explode: V(0, -0.5, 0), label: 'Βάση με LED' },
      { object: shell, explode: V(0, 0.3, 0), label: 'Πάνελ λιθοφάνειας' },
      { object: cap, explode: V(0, 0.8, 0), label: 'Δαχτυλίδι' },
    ],
    roles: { accent: [m.base] },
    light, sizeMm: sizeOf(group),
  };
}

/* ---------- 8. NFC business stand (B2B only) ---------- */
async function nfc(o, clip) {
  const { font, text } = await safeText('literata', o.text, 'ELIA');
  const m = mats(o, clip);
  const W = 1.7, H = 2.3;
  const face = new THREE.Group();
  const plate = mesh(extrude(roundedRectShape(W, H, 0.1), 0.12, 0.02), m.base);
  // Four generic icon tiles (not the networks' logos) and a TAP mark with NFC waves.
  for (let i = 0; i < 4; i++) {
    const tile = mesh(extrude(roundedRectShape(0.22, 0.22, 0.06), 0.03, 0.008), m.letters);
    tile.position.set(-0.42 + i * 0.28, H / 2 - 0.36, 0.13);
    face.add(tile);
  }
  const t = textShapes(font, text, 0.36);
  const letters = mesh(extrudeText(t.shapes, 0.035), m.letters);
  letters.position.set(0, 0.12, 0.13);
  const { font: f2 } = await safeText('inter-tight', 'TAP', 'TAP');
  const tap = textShapes(f2, 'TAP', 0.16);
  const tapMesh = mesh(extrudeText(tap.shapes, 0.03), m.letters);
  tapMesh.position.set(0.25, -H / 2 + 0.32, 0.13);
  for (let i = 0; i < 3; i++) {
    const arc = mesh(new THREE.TorusGeometry(0.07 + i * 0.06, 0.012, 6, 24, Math.PI * 0.6), m.letters);
    arc.rotation.z = -Math.PI * 0.3; arc.position.set(0.52, -H / 2 + 0.33, 0.14);
    face.add(arc);
  }
  face.add(plate, letters, tapMesh);
  face.rotation.x = -0.21;
  face.position.set(0, H / 2 + 0.08, 0);
  const foot = mesh(new RoundedBoxGeometry(W, 0.12, 1.0, 3, 0.04), filament('stone', { clip }));
  foot.position.set(0, 0.06, -0.1);
  const lip = mesh(new RoundedBoxGeometry(W, 0.2, 0.1, 2, 0.03), filament('stone', { clip }));
  lip.position.set(0, 0.16, 0.32);
  const inner = new THREE.Group(); inner.add(face, foot, lip);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group,
    parts: [
      { object: foot, explode: V(0, -0.4, 0), label: 'Βάση' },
      { object: plate, explode: V(0, 0, -0.3), label: 'Πλάκα με τσιπ NFC από πίσω' },
      { object: letters, explode: V(0, 0, 0.5), label: 'Επωνυμία' },
    ],
    roles: { base: [m.base], letters: [m.letters] },
    sizeMm: sizeOf(group),
  };
}

/* ---------- Car parts (business, direction 04). Shapes follow the studio's TikTok videos;
   simplified previews, not the real parts' measurements. ---------- */

/** Shift knob for a VW Transporter T4: a tapered black grip with a coloured cap disc. */
async function shiftKnob(o, clip) {
  const m = mats(o, clip);
  const H = 3.6; // ~90 mm
  // Lathe profile (radius, height): narrow at the boot, swelling towards a softly rounded top.
  const pts = [[0, 0], [0.5, 0], [0.52, 0.08], [0.5, 0.3], [0.55, 1.4], [0.66, H - 0.35], [0.7, H - 0.16], [0.66, H - 0.04], [0.58, H], [0, H]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const grip = mesh(new THREE.LatheGeometry(pts, 64), m.base);
  const cap = mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 64), m.accent);
  cap.position.y = H + 0.02;
  const collar = mesh(new THREE.TorusGeometry(0.5, 0.05, 10, 48), m.base);
  collar.rotation.x = Math.PI / 2; collar.position.y = 0.32;
  const inner = new THREE.Group(); inner.add(grip, cap, collar);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group,
    parts: [{ object: cap, explode: V(0, 0.7, 0), label: 'Καπάκι σε δεύτερο χρώμα' }, { object: grip, explode: V(0, 0, 0), label: 'Λαβή' }],
    roles: { base: [m.base], accent: [m.accent] },
    sizeMm: sizeOf(group),
  };
}

/** Shift-pattern plate for a tractor: black plate, raised H gates and gear labels. */
async function shiftPlate(o, clip) {
  const m = mats(o, clip);
  const { font } = await safeText('inter-tight', 'PIR125', 'P');
  const W = 3.4, D = 1.25;
  const face = new THREE.Group();
  const plate = mesh(extrude(roundedRectShape(W, D, 0.14), 0.08, 0.015), m.base);
  face.add(plate);
  const bar = (x, y, w, h) => { const b = mesh(new RoundedBoxGeometry(w, h, 0.05, 2, 0.02), m.letters); b.position.set(x, y, 0.1); face.add(b); };
  // Left gate (range lever): a hook up to P, a bar across, down to II and R.
  bar(-1.15, 0, 0.09, 0.52); bar(-0.88, 0, 0.55, 0.09); bar(-0.6, 0, 0.09, 0.52); bar(-1.0, 0.22, 0.32, 0.08);
  // Right gate (gears): a plain H.
  bar(0.35, 0, 0.09, 0.52); bar(0.72, 0, 0.75, 0.09); bar(1.1, 0, 0.09, 0.52);
  const label = (s, x, y, mat) => { const t = textShapes(font, s, 0.17); const l = mesh(extrudeText(t.shapes, 0.03), mat); l.position.set(x, y, 0.1); face.add(l); };
  label('P', -0.88, 0.36, m.letters); label('I', -0.6, 0.39, m.letters); label('II', -1.15, -0.39, m.accent); label('R', -0.6, -0.39, m.letters);
  label('1-5', 0.35, 0.39, m.letters); label('4-8', 1.1, 0.39, m.accent); label('2-6', 0.35, -0.39, m.letters); label('3-7', 1.1, -0.39, m.accent);
  face.rotation.x = -Math.PI / 2 + 0.28; // lies almost flat, tipped towards the viewer
  const inner = new THREE.Group(); inner.add(face);
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group,
    parts: [{ object: plate, explode: V(0, -0.3, 0), label: 'Πλακέτα' }],
    roles: { base: [m.base], letters: [m.letters], accent: [m.accent] },
    sizeMm: sizeOf(group),
  };
}

/** Sunroof slider rail for BMW E36/E39/E46/X5: a tapered clip with ribs, a window and two prongs. */
async function sunroofSlider(o, clip) {
  const m = mats(o, clip);
  const L = 2.4, Hh = 0.32; // ~60 mm long
  // Top-view outline: wide at the back, narrowing to the clip end.
  const s = new THREE.Shape();
  s.moveTo(-L / 2, -0.42); s.lineTo(L / 2 - 0.35, -0.24); s.lineTo(L / 2, -0.24); s.lineTo(L / 2, 0.24); s.lineTo(L / 2 - 0.35, 0.24); s.lineTo(-L / 2, 0.42); s.closePath();
  const win = new THREE.Path(); win.moveTo(-0.95, -0.17); win.lineTo(-0.55, -0.15); win.lineTo(-0.55, 0.15); win.lineTo(-0.95, 0.17); win.closePath();
  s.holes.push(win);
  const body = mesh(new THREE.ExtrudeGeometry(s, { depth: Hh, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }), m.base);
  body.rotation.x = -Math.PI / 2; // extrude upwards
  const inner = new THREE.Group(); inner.add(body);
  // Ribs across the top: the grip the slider's printed layers show in the video.
  for (let i = 0; i < 9; i++) {
    const x = -0.35 + i * 0.12, w = 0.78 - (x + 0.35) * 0.18;
    const rib = mesh(new THREE.BoxGeometry(0.04, 0.05, w), m.base);
    rib.position.set(x, Hh + 0.045, 0); inner.add(rib);
  }
  const block = mesh(new RoundedBoxGeometry(0.42, 0.22, 0.86, 2, 0.03), m.base);
  block.position.set(-1.0, Hh + 0.13, 0); inner.add(block);
  for (const z of [-0.13, 0.13]) {
    const prong = mesh(new RoundedBoxGeometry(0.42, 0.24, 0.07, 2, 0.02), m.base);
    prong.position.set(L / 2 + 0.17, 0.14, z); inner.add(prong);
  }
  const group = new THREE.Group(); group.add(inner);
  settle(inner, true);
  return {
    group,
    parts: [{ object: block, explode: V(0, 0.5, 0), label: 'Μπλοκ στήριξης' }, { object: body, explode: V(0, 0, 0), label: 'Σώμα οδηγού' }],
    roles: { base: [m.base] },
    sizeMm: sizeOf(group),
  };
}

/* ---------- Registry ---------- */
export const MODELS = {
  keychain: { build: keychain, defaults: { text: 'ΜΑΡΙΑ', font: 'inter-tight', base: 'black', letters: 'lilac' }, roles: ['base', 'letters'], view: { pitch: 0.12, dist: 1.25 } },
  crest: { build: crest, defaults: { text: 'Κ·Μ', subline: 'EST. 2026', font: 'inter-tight', base: 'graphite', accent: 'cobalt', letters: 'stone' }, roles: ['base', 'accent', 'letters'], view: { pitch: 0.1, dist: 1.3 } },
  desk: { build: desk, defaults: { text: 'ΕΛΕΝΗ', subline: 'STUDIO', font: 'inter-tight', base: 'stone', accent: 'cobalt', letters: 'graphite' }, roles: ['base', 'accent', 'letters'], view: { pitch: 0.22, dist: 1.25 } },
  arch: { build: arch, defaults: { text: 'ΣΠΙΤΙ', subline: 'EST. 2026', font: 'inter-tight', base: 'graphite', accent: 'sand', letters: 'stone' }, roles: ['base', 'accent', 'letters'], view: { pitch: 0.12, dist: 1.3 } },
  coaster: { build: coaster, defaults: { base: 'stone', accent: 'black' }, roles: ['base', 'accent'], view: { pitch: 0.55, dist: 1.25 } },
  pendant: { build: pendant, defaults: { base: 'translucent' }, roles: ['base'], view: { pitch: 0.08, dist: 1.3 } },
  lithophane: { build: lithophane, defaults: { base: 'translucent', accent: 'graphite' }, roles: ['accent'], view: { pitch: 0.12, dist: 1.35 } },
  nfc: { build: nfc, defaults: { text: 'ELIA', base: 'forest', letters: 'stone' }, roles: ['base', 'letters'], view: { pitch: 0.15, dist: 1.3 } },
  'shift-knob': { build: shiftKnob, defaults: { base: 'black', accent: '#E9A23B' }, roles: ['base', 'accent'], view: { pitch: 0.18, dist: 1.25 } },
  'shift-plate': { build: shiftPlate, defaults: { base: 'black', letters: 'stone', accent: '#E9C43B' }, roles: ['base', 'letters', 'accent'], view: { pitch: 0.42, dist: 1.15 } },
  'sunroof-slider': { build: sunroofSlider, defaults: { base: 'black' }, roles: ['base'], view: { pitch: 0.4, dist: 1.2 } },
};

export async function buildModel(id, options = {}, clip = null) {
  const def = MODELS[id];
  if (!def) throw new Error(`Unknown model ${id}`);
  const opts = { ...def.defaults, ...options };
  const model = await def.build(opts, clip);
  model.id = id;
  model.options = opts;
  return model;
}

/** Applies an exploded-view amount (0 = assembled, 1 = fully apart). */
export function explode(model, amount) {
  for (const p of model.parts) {
    const o = p.object;
    if (!o.userData.home) o.userData.home = o.position.clone();
    o.position.copy(o.userData.home).addScaledVector(p.explode, amount);
  }
}

export function recolour(model, role, colourId) {
  (model.roles[role] || []).forEach(mat => { mat.color.set(colourIdToHex(colourId)); mat.userData.colourId = colourId; });
}
import { colourHex as colourIdToHex } from './materials.js';
