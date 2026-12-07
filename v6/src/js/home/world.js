// THE INFINITE WORKSHOP — the homepage's single 3D world.
//
// How it works, in three ideas:
//  1. One fixed canvas behind the page, one renderer, one scene. The HTML scrolls normally on
//     top of it, so browser history, keyboard, touch and screen readers behave as on any page.
//  2. Each scene boundary is a GSAP ScrollTrigger that only reports a number from 0 to 1.
//     Nothing is "played"; scroll position simply IS the progress.
//  3. Every frame, those numbers are folded into one pose (camera, objects, layers, background)
//     by mixing a key pose per scene, in order:  HERO → LAYERS → CUSTOM → UNIVERSE → MAKING → HERO.
//     The last key pose is the first one, so the final frame equals the opening frame. That is
//     the loop: the page ends where it began, and "back to the start" is visually seamless.
import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createRenderer, studioEnvironment, addStudioLights, shadowCatcher, RenderLoop, disposeObject, qualityTier } from '../three/core.js';
import { buildModel, explode } from '../three/models.js';
import { filament, ghost } from '../three/materials.js';
import { reducedMotion, finePointer, isDesktop, clamp, lerp, range, smooth } from '../lib/env.js';

gsap.registerPlugin(ScrollTrigger);

const STONE = new THREE.Color('#F1F0EA');
const GRAPHITE = new THREE.Color('#252831');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------------- Key poses ---------------- */
// Every field is a number or an array of numbers, so poses can be mixed generically.
const HERO = {
  cam: [0.4, 0.55, 8.2], look: [0, 0.05, 0], frameX: 0.2, frameY: 0,
  heroPos: [0, 0.1, 0], heroRot: [0.12, -0.5, 0.05], heroScale: 1,
  explode: 0, print: 1, solid: 1, ghost: 0, plate: 0,
  custom: 0, customPos: [1.6, -0.4, -1], universe: 0, printer: 0, dark: 0, floaters: 1,
};
function layersPose(L) {
  const exploding = L < 0.42;
  return {
    ...HERO,
    cam: [lerp(-1.5, 1.5, L), 5.6, 7.4], look: [0, -0.55, 0], frameX: -0.22, frameY: 0,
    heroPos: [0, -0.5, 0], heroRot: [-Math.PI / 2, 0, lerp(0.25, -0.15, L)],
    explode: exploding ? smooth(range(L, 0.04, 0.28)) : 1 - smooth(range(L, 0.42, 0.82)),
    solid: exploding ? 1 - range(L, 0.28, 0.38) : 1,
    print: exploding ? 1 : range(L, 0.42, 0.94),
    ghost: Math.min(range(L, 0.28, 0.38), 1 - range(L, 0.94, 1)) * 0.9,
    plate: 1, floaters: 0.35,
  };
}
const CUSTOM = { ...HERO, cam: [0, 0.35, 7.6], look: [0, 0.05, 0], frameX: 0.2, heroScale: 0, heroPos: [-1.8, -0.6, -1.2], custom: 1, customPos: [0, 0.05, 0], floaters: 0.5 };
const UNIVERSE = { ...CUSTOM, cam: [0, 0.7, 12.5], look: [0, 0.2, 0], frameX: 0, frameY: -0.05, custom: 0, customPos: [-2, 1, -2], universe: 1, floaters: 0 };
const MAKING = { ...HERO, cam: [4.6, 4.2, 10.4], look: [0, 1.3, 0], frameX: 0.2, frameY: -0.03, heroScale: 0, universe: 0, printer: 1, dark: 1, floaters: 0 };

function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out = {};
  for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t);
  return out;
}
function copyPose(target, src, k) {
  for (const key in src) {
    if (Array.isArray(src[key])) src[key].forEach((v, i) => { target[key][i] = lerp(target[key][i], v, k); });
    else target[key] = lerp(target[key], src[key], k);
  }
}

/* ---------------- The printer (Scene 05), built in code ----------------
   An open-frame "CoreXY" printer, the kind the studio runs: the print head moves left-right and
   front-back on the top frame at a fixed height, and the bed sinks one layer at a time. Light
   stone body and aluminium frame, so it reads against the dark scene; cobalt only for accents. */

// A faint pool of light on the floor under the printer, so it stands somewhere rather than floats.
function floorGlow() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.13)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.001;
  return m;
}

/* ---------------- The collection (Scene 04): portfolio photos as floating cards ---------------- */
// The owner's own work, the same photos as «Τα έργα μας» (community.html).
const PORTFOLIO = [
  '15-zeta-heart-keychain-01', '04-pendant-lamp-warm', '08-nfc-stand-elia-01', '16-christiana-keychain',
  '28-rose-bear-gift', '12-logo-bag-tag-02', '24-ntivanaki-nfc-stand', '21-minifox-keychain',
  '05-pendant-lamp-white-01', '18-artichoke-coffee-keychain', '23-mannequin-bobiras-coaster', '29-retro-console-keychain',
];
// Six lanes at different depths and heights (y is relative to the band's centre). Far lanes hold
// bigger cards so they still read, and drift slower: that difference in speed is the depth.
// Kept within the band (measured at 1440 × 900): higher lanes ran behind the heading, lower ones
// behind the hint line above the rail, and text over a photo is hard to read.
const LANES = [
  { z: -1.2, y: 0.35, h: 1.5, dx: 0 },
  { z: -4.5, y: -0.75, h: 1.7, dx: 0.6 },
  { z: -2.6, y: 0.75, h: 1.4, dx: -0.4 },
  { z: -7.0, y: -0.1, h: 2.0, dx: 0.3 },
  { z: -1.8, y: -0.55, h: 1.3, dx: -0.2 },
  { z: -5.5, y: 0.9, h: 1.7, dx: 0.5 },
];
const PHOTO_GAP = 2.3; // world units between neighbouring cards along the strip

// A photo with rounded corners, as a texture. Resolves with its aspect ratio.
function photoCard(url, texW) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const aspect = img.naturalWidth / img.naturalHeight;
      const c = document.createElement('canvas');
      c.width = texW; c.height = Math.round(texW / aspect);
      const x = c.getContext('2d');
      if (x.roundRect) { x.beginPath(); x.roundRect(0, 0, c.width, c.height, texW * 0.06); x.clip(); }
      x.drawImage(img, 0, 0, c.width, c.height);
      const texture = new THREE.CanvasTexture(c);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      resolve({ texture, aspect });
    };
    img.onerror = reject;
    img.src = new URL(url, document.baseURI).href;
  });
}

// One soft shadow shared by every card. Drawn with shadowBlur (Safari's canvas has no blur filter
// before 18): the rectangle itself sits off the canvas, only its shadow lands on it.
function cardShadow() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160;
  const x = c.getContext('2d');
  x.shadowColor = 'rgba(37, 40, 49, 0.45)'; x.shadowBlur = 16; x.shadowOffsetX = 1000;
  x.fillRect(16 - 1000, 18, 96, 124);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A tube whose path is rewritten every frame without allocating: the filament's PTFE tube.
function liveTube(segments, radial, radius, material) {
  const stride = radial + 1;
  const pos = new Float32Array((segments + 1) * stride * 3), nor = new Float32Array(pos.length);
  const idx = [];
  for (let i = 0; i < segments; i++) for (let j = 0; j < radial; j++) {
    const a = i * stride + j, b = a + stride;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  const curve = new THREE.CubicBezierCurve3(V(), V(), V(), V());
  const P = V(), T = V(), N = V(), B = V(), n = V(), UP = V(0, 1, 0), X = V(1, 0, 0);
  return {
    mesh, curve,
    update() {
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        curve.getPoint(u, P); curve.getTangent(u, T);
        B.crossVectors(T, Math.abs(T.y) > 0.95 ? X : UP).normalize();
        N.crossVectors(B, T).normalize();
        for (let j = 0; j <= radial; j++) {
          const a = (j / radial) * Math.PI * 2;
          n.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
          const k = (i * stride + j) * 3;
          nor[k] = n.x; nor[k + 1] = n.y; nor[k + 2] = n.z;
          pos[k] = P.x + n.x * radius; pos[k + 1] = P.y + n.y * radius; pos[k + 2] = P.z + n.z * radius;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.normal.needsUpdate = true;
    },
  };
}

function buildPrinter() {
  const g = new THREE.Group();
  const core = new THREE.Group(); g.add(core);        // the printer itself
  const shelf = new THREE.Group(); g.add(shelf);      // spare spools beside it (hidden in narrow windows)
  const body = filament('stone', { finish: 'matte' });
  const alu = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.85, roughness: 0.36 });
  const steel = filament('metal', { finish: 'metal' });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.2, roughness: 0.42 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0d0e11, metalness: 0.1, roughness: 0.12 });
  const pei = new THREE.MeshStandardMaterial({ color: 0xb8925a, metalness: 0.55, roughness: 0.62 });
  const glowCobalt = new THREE.MeshBasicMaterial({ color: 0x4f78ff });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xfff1dc });
  const glowHot = new THREE.MeshBasicMaterial({ color: 0xffa35c });
  const shade = m => { m.castShadow = m.receiveShadow = true; return m; };
  const box = (parent, w, h, d, mat, x, y, z, r = 0.2) => { const m = shade(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r), mat)); m.position.set(x, y, z); parent.add(m); return m; };
  const cyl = (parent, r, h, mat, x, y, z, seg = 24) => { const m = shade(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat)); m.position.set(x, y, z); parent.add(m); return m; };

  /* Body: plinth with a screen and feet. */
  const PX = 1.45, PZ = 1.3, BASE = 0.5, TOP = 3.5;
  box(core, 3.2, BASE, 2.9, body, 0, BASE / 2 + 0.06, 0, 0.12);
  [[-1.35, -1.2], [1.35, -1.2], [-1.35, 1.2], [1.35, 1.2]].forEach(([x, z]) => cyl(core, 0.1, 0.06, carbon, x, 0.03, z, 16));
  const screen = box(core, 0.95, 0.3, 0.04, glass, 0.8, 0.33, 1.46, 0.3);
  const track = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.035), new THREE.MeshBasicMaterial({ color: 0x3a3f4a }));
  track.position.set(0, -0.06, 0.021); screen.add(track);
  const barGeo = new THREE.PlaneGeometry(0.78, 0.035); barGeo.translate(0.39, 0, 0);
  const bar = new THREE.Mesh(barGeo, glowCobalt); bar.position.set(-0.39, -0.06, 0.022); screen.add(bar);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), glowCobalt); dot.position.set(-0.36, 0.06, 0.021); screen.add(dot);
  box(core, 0.7, 0.025, 0.02, glowCobalt, -0.95, 0.2, 1.465, 0.3); // status light strip

  /* Frame: four aluminium posts and a top ring, with a warm light bar under the front edge. */
  [[-PX, -PZ], [PX, -PZ], [-PX, PZ], [PX, PZ]].forEach(([x, z]) => box(core, 0.13, TOP - BASE, 0.13, alu, x, (TOP + BASE) / 2 + 0.06, z, 0.1));
  const ringY = TOP + 0.06;
  [-PZ, PZ].forEach(z => box(core, PX * 2 + 0.13, 0.13, 0.13, alu, 0, ringY, z, 0.1));
  [-PX, PX].forEach(x => box(core, 0.13, 0.13, PZ * 2, alu, x, ringY, 0, 0.1));
  box(core, PX * 2 - 0.3, 0.025, 0.05, glowWarm, 0, ringY - 0.08, PZ - 0.06, 0.3);

  /* Z axis: two lead screws at the back carry the bed. */
  [-0.9, 0.9].forEach(x => cyl(core, 0.035, TOP - BASE, steel, x, (TOP + BASE) / 2 + 0.06, -PZ + 0.12, 12));

  /* Bed: carrier, textured sheet, and the vase being printed on it. */
  const bed = new THREE.Group(); core.add(bed);
  box(bed, 2.5, 0.07, 2.3, carbon, 0, 0, 0, 0.3);
  box(bed, 2.36, 0.016, 2.16, pei, 0, 0.043, 0, 0.4);
  [-0.9, 0.9].forEach(x => box(bed, 0.22, 0.06, 0.3, carbon, x, 0, -1.2, 0.3)); // arms to the lead screws
  const H = 1.5, pts = [];
  for (let i = 0; i <= 120; i++) { const t = i / 120; pts.push(new THREE.Vector2(0.28 + 0.34 * Math.sin(t * Math.PI * 0.85 + 0.25) + 0.01 * Math.sin(t * 160), t * H)); }
  pts.unshift(new THREE.Vector2(0, 0));
  const clip = new THREE.Plane(V(0, -1, 0), 0);
  const vase = shade(new THREE.Mesh(new THREE.LatheGeometry(pts, 96), filament('cobalt', { clip: [clip] })));
  vase.position.y = 0.052; bed.add(vase);
  const skirt = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.012, 6, 96), filament('cobalt'));
  skirt.rotation.x = Math.PI / 2; skirt.position.y = 0.056; bed.add(skirt);

  /* Motion system at the top: a carbon beam riding on the side rails, the head riding on the beam. */
  const HEADY = 3.05;
  const gantry = new THREE.Group(); gantry.position.y = HEADY + 0.06; core.add(gantry);
  box(gantry, PX * 2 - 0.1, 0.08, 0.08, carbon, 0, 0, 0, 0.3);
  [-PX + 0.1, PX - 0.1].forEach(x => box(gantry, 0.16, 0.16, 0.24, carbon, x, 0.04, 0, 0.25));
  const head = new THREE.Group(); head.position.y = -0.06; gantry.add(head);
  box(head, 0.46, 0.52, 0.42, body, 0, 0.02, 0, 0.18);
  const fan = cyl(head, 0.15, 0.03, filament('cobalt'), 0, 0.04, 0.215, 32); fan.rotation.x = Math.PI / 2;
  const hub = cyl(head, 0.05, 0.035, carbon, 0, 0.04, 0.23, 16); hub.rotation.x = Math.PI / 2;
  cyl(head, 0.045, 0.1, carbon, 0, 0.32, 0, 12); // where the tube enters
  box(head, 0.2, 0.1, 0.18, steel, 0, -0.3, 0, 0.15); // heater block
  const nozzle = shade(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 16), steel)); nozzle.rotation.x = Math.PI; nozzle.position.y = -0.41; head.add(nozzle);
  const hot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), glowHot); hot.position.y = -0.47; head.add(hot);
  const TIP = HEADY - 0.47; // world height of the nozzle tip, relative to the printer

  /* The spool that feeds it, on the right side, and its tube to the head. */
  const spool = (colour, parent) => {
    const s = new THREE.Group();
    const flange = new THREE.CylinderGeometry(0.48, 0.48, 0.035, 48);
    const wound = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 48), filament(colour, { finish: 'matte' })));
    const f1 = shade(new THREE.Mesh(flange, carbon)); f1.position.y = 0.17;
    const f2 = f1.clone(); f2.position.y = -0.17;
    const holeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 24), body);
    s.add(wound, f1, f2, holeRim);
    parent.add(s); return s;
  };
  const feed = spool('cobalt', core);
  feed.rotation.z = Math.PI / 2; feed.position.set(PX + 0.36, 2.25, -0.35);
  cyl(core, 0.05, 0.5, alu, PX + 0.2, 2.25, -0.35, 12).rotation.z = Math.PI / 2; // holder arm
  const tube = liveTube(36, 8, 0.028, new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.3, transparent: true, opacity: 0.8 }));
  core.add(tube.mesh);

  /* Spare spools beside the printer: the materials, standing on the floor. */
  ['stone', 'lilac', 'red'].forEach((c, i) => {
    const s = spool(c, shelf);
    s.rotation.set(Math.PI / 2, 0, 0.3);
    s.position.set(-2.35 - (i % 2) * 0.25, 0.48, 0.95 - i * 0.95);
  });

  let printing = 0; // seconds into the current print
  const CYCLE = 15, N = 240;
  const headW = V(), topW = V();
  return {
    group: g, shelf,
    update(dt, t, animate) {
      if (animate) printing = (printing + dt) % (CYCLE + 1.5);
      else printing = CYCLE * 0.62; // reduced motion: a still frame, mid-print
      const p = clamp(printing / CYCLE);
      const h = p * H;
      const theta = t * 5.2;
      const r = 0.28 + 0.34 * Math.sin(p * Math.PI * 0.85 + 0.25);
      // CoreXY: the head traces the vase wall at a fixed height; the bed sinks as layers stack up.
      gantry.position.z = animate ? Math.sin(theta) * r : 0.3;
      head.position.x = animate ? Math.cos(theta) * r : r * 0.9;
      bed.position.y = TIP - 0.06 - h;
      // Clipping planes are in world space: find where the top of the print is in the world now.
      vase.updateWorldMatrix(true, false);
      clip.constant = vase.localToWorld(topW.set(0, h, 0)).y;
      bar.scale.x = Math.max(0.001, p);
      hot.visible = p < 1;
      feed.rotation.x += animate ? dt * 0.5 : 0;
      // Tube: leaves the top of the spool, arcs over, drops into the head.
      head.getWorldPosition(headW); core.worldToLocal(headW);
      const c = tube.curve;
      c.v0.set(PX + 0.36, 2.25 + 0.42, -0.35);
      c.v1.set(PX + 0.36, 3.9, -0.35);
      c.v2.set(headW.x + 0.3, headW.y + 1.0, headW.z);
      c.v3.set(headW.x, headW.y + 0.36, headW.z);
      tube.update();
      return { layer: Math.min(N, Math.floor(p * N)), total: N, pct: Math.round(p * 100) };
    },
  };
}

/* ---------------- Recurring geometry: the "layer chips" ---------------- */
function buildFloaters() {
  const g = new THREE.Group();
  const geo = new RoundedBoxGeometry(0.55, 0.035, 0.36, 2, 0.015);
  const mats = [filament('stone'), filament('cobalt'), filament('graphite'), filament('stone')];
  const spots = [[-3.4, 1.6, -2], [3.6, 2.1, -3], [-2.6, -1.4, -1], [4.2, -0.9, -2.5], [-4.6, 0.3, -4], [2.4, 2.8, -5], [0.6, -2.0, -3], [-1.2, 2.6, -4]];
  const items = spots.map(([x, y, z], i) => {
    const m = new THREE.Mesh(geo, mats[i % mats.length]);
    m.position.set(x, y, z); m.rotation.set(0.6 * i, 0.9 * i, 0.3 * i); m.castShadow = true;
    m.userData.home = m.position.clone(); m.userData.phase = i * 1.37;
    g.add(m); return m;
  });
  return { group: g, items };
}

/* =====================================================================
   startWorld
   ===================================================================== */
export async function startWorld() {
  const root = document.querySelector('[data-world]');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  root.append(canvas);

  const tier = qualityTier();
  const renderer = createRenderer(canvas, { tier, alpha: false });
  renderer.setClearColor(STONE, 1);
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.5;
  const lights = addStudioLights(scene, renderer);
  const floor = shadowCatcher(30, 0.12);
  floor.position.y = -1.45;
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);

  /* --- Hero keychain, with a clipping plane for the layer-by-layer print --- */
  const printLocal = new THREE.Plane(V(0, 0, -1), 0);
  const printWorld = new THREE.Plane();
  const hero = await buildModel('keychain', { text: 'ΙΔΕΑ', base: 'graphite', letters: 'cobalt', scale: 1.25 }, [printWorld]);
  const heroHolder = new THREE.Group();
  heroHolder.add(hero.group);
  scene.add(heroHolder);
  hero.group.traverse(o => { if (o.isMesh) { o.material.transparent = false; } });
  const heroBox = new THREE.Box3().setFromObject(hero.group);
  const zMin = heroBox.min.z, zMax = heroBox.max.z;
  // Wireframe "digital" twin, attached to each part so it follows the exploded view.
  const ghostMat = ghost();
  hero.group.traverse(o => { if (o.isMesh && !o.userData.isGhost) { const gm = new THREE.Mesh(o.geometry, ghostMat); gm.userData.isGhost = true; o.add(gm); } });
  const heroSolids = [], heroGhosts = [];
  hero.group.traverse(o => { if (o.isMesh) (o.userData.isGhost ? heroGhosts : heroSolids).push(o); });
  const layersTotal = Math.max(10, Math.round(hero.sizeMm.d / 0.2));

  /* --- Build plate + slice plane (Scene 02) --- */
  const plate = new THREE.Mesh(new RoundedBoxGeometry(4.0, 0.08, 2.4, 3, 0.03), filament('graphite', { finish: 'matte' }));
  plate.receiveShadow = true; plate.position.y = -0.62;
  scene.add(plate);
  const sliceMat = new THREE.MeshBasicMaterial({ color: 0x2f5bff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  const slice = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.2), sliceMat);
  const sliceEdge = new THREE.LineSegments(new THREE.EdgesGeometry(slice.geometry), new THREE.LineBasicMaterial({ color: 0x2f5bff, transparent: true }));
  slice.add(sliceEdge);
  slice.rotation.x = -Math.PI / 2;
  scene.add(slice);

  /* --- Customisation slot (Scene 03), rebuilt on each step --- */
  const customHolder = new THREE.Group();
  scene.add(customHolder);
  let customModel = null, customToken = 0;
  const CUSTOM_STEPS = [
    { model: 'keychain', text: 'ΜΑΡΙΑ', font: 'inter-tight', base: 'black', letters: 'lilac', scale: 1.15 },
    { model: 'keychain', text: 'NIKOS', font: 'comfortaa', base: 'stone', letters: 'red', scale: 1.15 },
    { model: 'desk', text: 'ΕΛΕΝΗ', subline: 'STUDIO', font: 'literata', base: 'stone', letters: 'graphite', accent: 'cobalt', scale: 1 },
  ];
  let customStep = -1, typedName = '';
  async function showCustom(step) {
    const token = ++customToken;
    const def = { ...CUSTOM_STEPS[step] };
    if (typedName) def.text = typedName;
    const m = await buildModel(def.model, def);
    if (token !== customToken) { disposeObject(m.group); return; }
    if (customModel) { customHolder.remove(customModel.group); disposeObject(customModel.group); }
    customModel = m;
    const box = new THREE.Box3().setFromObject(m.group);
    m.group.position.y -= box.getCenter(V()).y;
    const s = 2.9 / Math.max(box.getSize(V()).x, 1.2);
    m.group.scale.setScalar(Math.min(1.1, s));
    customHolder.add(m.group);
    document.querySelector('[data-custom-readout]')?.replaceChildren(document.createTextNode(`«${m.text}» · ${m.sizeMm.w} × ${m.sizeMm.h} mm`));
  }

  /* --- The collection (Scene 04), built when the visitor gets close ---
     Real portfolio photos float as cards at three depths and drift past as you scroll; the one
     3D object, an NFC review stand, turns with the scroll inside the band above the product rail. */
  const universe = new THREE.Group();
  scene.add(universe);
  const railCards = [...document.querySelectorAll('[data-rail-card]')];
  const bandEl = document.querySelector('.universe__space');
  const photos = [];          // { mesh, shadow, x, y, z, h, phase }
  const nfcHolder = new THREE.Group();
  universe.add(nfcHolder);
  let nfcHeight = 1;
  let universeBuilt = false;
  async function buildUniverse() {
    if (universeBuilt) return; universeBuilt = true;
    const shadowTex = cardShadow();
    const texW = renderer.userData.tier === 'low' ? 384 : 512;
    PORTFOLIO.forEach((name, i) => {
      const lane = LANES[i % LANES.length];
      const slot = { x: i * PHOTO_GAP + lane.dx, y: lane.y, z: lane.z, h: lane.h, phase: i * 1.7, mesh: null, shadow: null };
      photos.push(slot);
      photoCard(`assets/img/photos/${name}-640.webp`, texW).then(({ texture, aspect }) => {
        const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, alphaTest: 0.02 });
        slot.mesh = new THREE.Mesh(new THREE.PlaneGeometry(slot.h * aspect, slot.h), mat);
        const sMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false });
        // The shadow texture's rectangle fills 75% × 77.5% of it: size the plane so that equals the card.
        slot.shadow = new THREE.Mesh(new THREE.PlaneGeometry(slot.h * aspect / 0.75, slot.h / 0.775), sMat);
        universe.add(slot.shadow, slot.mesh);
      }).catch(() => {}); // a missing photo leaves a gap, never an error
    });
    // The colours and name of a real stand the studio made (photo 08-nfc-stand-elia floats nearby).
    const m = await buildModel('nfc', { text: 'ELIA', base: 'forest', letters: 'stone' });
    if (m.light) m.light.parent.remove(m.light); // keep one lighting setup: no extra lights in the shared scene
    const box = new THREE.Box3().setFromObject(m.group), size = box.getSize(V());
    m.group.position.sub(box.getCenter(V()));
    nfcHeight = size.y;
    nfcHolder.add(m.group);
  }

  /* --- Printer (Scene 05), built lazily too ---
     It lives on layer 1, which the main camera does not see. A second camera (layer 1 only) draws it
     into the page's .print-stage window each frame, framed to fit that window. So it scrolls with
     the page like any element, and the text panels above and below can never crop it. */
  let printer = null;
  const printerHolder = new THREE.Group();
  scene.add(printerHolder);
  const stageEl = document.querySelector('.print-stage');
  const pcam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  pcam.layers.set(1);
  Object.values(lights).forEach(l => l.layers.enable(1)); // the same studio light, in both passes
  const fitWide = new THREE.Box3(), fitNarrow = new THREE.Box3();
  function ensurePrinter() {
    if (printer) return;
    printer = buildPrinter();
    printerHolder.add(printer.group);
    const catcher = shadowCatcher(9, 0.5);
    catcher.material.color.set(0x000000); // a graphite shadow would vanish on the graphite floor
    catcher.position.y = 0.002;
    printerHolder.add(catcher, floorGlow());
    printerHolder.scale.setScalar(0.78);
    printerHolder.position.set(0, -1.4, 0);
    printerHolder.traverse(o => o.layers.set(1));
    printerHolder.updateMatrixWorld(true);
    fitWide.setFromObject(printer.group);
    printer.shelf.visible = false; printer.group.remove(printer.shelf);
    fitNarrow.setFromObject(printer.group);
    printer.group.add(printer.shelf);
  }

  const floaters = buildFloaters();
  scene.add(floaters.group);

  // Declared BEFORE any ScrollTrigger: creating a pinned trigger can fire onUpdate synchronously
  // (WebKit does), and these consts must already exist then (temporal dead zone otherwise).
  /* ---------------- HTML read-outs driven by the world ---------------- */
  const meter = document.querySelector('[data-layer-meter]');
  const meterOut = document.querySelector('[data-layer-out]');
  const layerSteps = [...document.querySelectorAll('[data-layer-step]')];
  function updateLayerUi(L) {
    const pose = layersPose(L);
    const pct = L < 0.42 ? 0 : pose.print;
    meter?.style.setProperty('--layer', pct.toFixed(3));
    if (meterOut) meterOut.textContent = `${Math.round(pct * layersTotal)} / ${layersTotal}`;
    const step = L < 0.3 ? 0 : L < 0.42 ? 1 : L < 0.94 ? 2 : 3;
    layerSteps.forEach((li, i) => li.classList.toggle('is-active', i === step));
  }
  const customLis = [...document.querySelectorAll('[data-custom-step]')];
  function setCustomStep(step) {
    if (step === customStep) return;
    customStep = step;
    customLis.forEach((li, i) => li.classList.toggle('is-active', i === step));
    showCustom(step);
  }
  function markActive() {
    const n = railCards.length;
    const idx = Math.round(p.uni * (n - 1));
    railCards.forEach((c, i) => c.classList.toggle('is-active', i === idx));
  }
  const hudLayer = document.querySelector('[data-print-layer]');
  const hudPct = document.querySelector('[data-print-pct]');

  /* ---------------- Scroll → progress ---------------- */
  const p = { toLayers: 0, layers: 0, toCustom: 0, custom: 0, toUniverse: 0, uni: 0, uniV: 0, toMaking: 0, making: 0, toLoop: 0 };
  const motion = !reducedMotion();
  const q = v => (motion ? v : v > 0.5 ? 1 : 0); // reduced motion: jump between key poses, never glide
  const track = (sel, start, end, key, extra = {}) => ScrollTrigger.create({ trigger: sel, start, end, ...extra, onUpdate: s => { p[key] = q(s.progress); extra.onUpdate?.(s); }, onRefresh: s => { p[key] = q(s.progress); } });

  track('#scene-layers', 'top bottom', 'top top', 'toLayers');
  track('#scene-layers', 'top top', 'bottom bottom', 'layers', { onUpdate: s => updateLayerUi(s.progress) });
  track('#scene-custom', 'top bottom', 'top top', 'toCustom', { onUpdate: s => { if (s.progress > 0.2) buildUniverse(); } });
  track('#scene-custom', 'top top', 'bottom bottom', 'custom', { onUpdate: s => setCustomStep(Math.min(2, Math.floor(s.progress * 3))) });
  track('#scene-universe', 'top bottom', 'top top', 'toUniverse', { onUpdate: s => { buildUniverse(); if (s.progress > 0.5) ensurePrinter(); } });
  // Vertical progress through the whole collection, phones included (there the rail is a swipe):
  // it drives the photo drift and the NFC stand's turn.
  track('#scene-universe', 'top bottom', 'bottom top', 'uniV');

  // Product rail: pinned and driven by vertical scroll on desktop; native swipe on phones.
  const universeEl = document.querySelector('#scene-universe');
  const rail = universeEl.querySelector('.rail');
  const mm = gsap.matchMedia();
  mm.add({ desktop: '(min-width: 960px)', motion: '(prefers-reduced-motion: no-preference)' }, ctx => {
    if (ctx.conditions.desktop && ctx.conditions.motion) {
      universeEl.classList.add('is-pinned');
      const distance = () => Math.max(0, rail.scrollWidth - rail.clientWidth);
      const tween = gsap.to(rail, { x: () => -distance(), ease: 'none' });
      const st = ScrollTrigger.create({
        trigger: universeEl, start: 'top top', end: () => `+=${distance() + innerHeight * 0.3}`, pin: true, scrub: 0.6,
        animation: tween, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: s => { p.uni = s.progress; markActive(); },
      });
      // This pin is (re)created whenever the window crosses 960px (a tablet turned sideways), so it
      // ends up last in ScrollTrigger's list. Put the list back in page order, or the triggers below
      // measure before the pin's extra height exists and the 3D shows the wrong scene.
      ScrollTrigger.sort();
      return () => { universeEl.classList.remove('is-pinned'); st.kill(); tween.kill(); gsap.set(rail, { clearProps: 'x' }); };
    }
    const onRail = () => { p.uni = rail.scrollLeft / Math.max(1, rail.scrollWidth - rail.clientWidth); markActive(); };
    rail.addEventListener('scroll', onRail, { passive: true });
    onRail();
    return () => rail.removeEventListener('scroll', onRail);
  });

  track('#scene-making', 'top bottom', 'top top', 'toMaking', { onUpdate: () => ensurePrinter() });
  track('#scene-making', 'top top', 'bottom bottom', 'making');
  track('#scene-loop', 'top bottom', 'top top', 'toLoop');


  // "Try your name" field in Scene 03.
  const nameInput = document.querySelector('[data-name-try]');
  const studioLink = document.querySelector('[data-name-studio]');
  let nameTimer;
  nameInput?.addEventListener('input', () => {
    clearTimeout(nameTimer);
    nameTimer = setTimeout(() => {
      typedName = nameInput.value.trim().slice(0, 14).toUpperCase();
      if (studioLink) { const u = new URL(studioLink.href); typedName ? u.searchParams.set('text', typedName) : u.searchParams.delete('text'); studioLink.href = u.href; }
      showCustom(Math.max(0, customStep));
    }, 220);
  });

  /* ---------------- Pointer parallax (desktop only) ---------------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  if (finePointer() && motion) {
    addEventListener('pointermove', e => { pointer.tx = (e.clientX / innerWidth - 0.5) * 2; pointer.ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  }

  /* ---------------- Resize ---------------- */
  let W = 1, H = 1;
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  renderer.userData.onResize = resize;
  addEventListener('resize', resize, { passive: true });
  resize();

  /* ---------------- Frame ---------------- */
  // The world point on the plane z = zPlane that shows at screen pixel (px, py).
  const ndc = V(), ray = V(), bandW = V();
  function worldAtScreen(px, py, zPlane, out) {
    ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(camera);
    ray.subVectors(ndc, camera.position).normalize();
    return out.copy(camera.position).addScaledVector(ray, (zPlane - camera.position.z) / ray.z);
  }
  let spin = 0;
  const cur = structuredClone(HERO);
  const bg = new THREE.Color();
  const tmpM = new THREE.Matrix4();
  await showCustom(0); customStep = 0;

  function frame(dt, t) {
    const desktop = isDesktop();
    let target = HERO;
    target = mix(target, layersPose(p.layers), p.toLayers);
    target = mix(target, CUSTOM, p.toCustom);
    target = mix(target, UNIVERSE, p.toUniverse);
    target = mix(target, MAKING, p.toMaking);
    target = mix(target, HERO, p.toLoop);
    // Ease toward the target: scroll stays 1:1, the 3D settles a beat later, never overshoots.
    copyPose(cur, target, motion ? 1 - Math.pow(0.0008, dt) : 1);

    // Camera: phones are tall, so pull back to keep objects inside the frame, and frame them in the top half.
    const fit = Math.max(1, 0.95 / camera.aspect);
    pointer.x = lerp(pointer.x, pointer.tx, 0.05); pointer.y = lerp(pointer.y, pointer.ty, 0.05);
    const [lx, ly, lz] = cur.look;
    camera.position.set(lx + (cur.cam[0] - lx) * fit + pointer.x * 0.35, ly + (cur.cam[1] - ly) * fit - pointer.y * 0.2, lz + (cur.cam[2] - lz) * fit);
    camera.lookAt(lx, ly, lz);
    const fx = desktop ? cur.frameX : 0;
    const fy = desktop ? cur.frameY : 0.2 + cur.frameY * 0.5;
    camera.setViewOffset(W, H, -fx * W, fy * H, W, H);

    // Background: stone → graphite for the making scene.
    bg.copy(STONE).lerp(GRAPHITE, cur.dark);
    renderer.setClearColor(bg, 1);
    floor.material.opacity = lerp(0.12, 0.3, cur.dark);
    lights.key.intensity = lerp(2.2, 1.6, cur.dark);

    // Hero
    const float = motion ? Math.sin(t * 0.8) * 0.05 : 0;
    heroHolder.position.set(cur.heroPos[0], cur.heroPos[1] + float * (1 - cur.plate), cur.heroPos[2]);
    heroHolder.rotation.set(cur.heroRot[0], cur.heroRot[1] + (motion ? Math.sin(t * 0.45) * 0.08 : 0) * (1 - cur.plate), cur.heroRot[2]);
    heroHolder.scale.setScalar(Math.max(0.0001, cur.heroScale));
    heroHolder.visible = cur.heroScale > 0.01;
    explode(hero, cur.explode);
    // Print reveal: a plane rising through the keychain's thickness, in its own local space.
    heroHolder.updateMatrixWorld(true);
    const clipZ = cur.print >= 0.999 ? zMax + 10 : lerp(zMin, zMax, cur.print);
    printLocal.set(V(0, 0, -1), clipZ);
    printWorld.copy(printLocal).applyMatrix4(hero.group.matrixWorld);
    // Solid ↔ wireframe: hide the solid's material (not the mesh) so its wireframe child still renders.
    const solidOn = cur.solid > 0.02, ghostOn = cur.ghost > 0.02;
    heroSolids.forEach(m => { m.material.visible = solidOn; });
    heroGhosts.forEach(g => { g.visible = ghostOn; });
    ghostMat.opacity = cur.ghost * 0.5;
    // Slice plane sits at the current print height while printing.
    const printing = cur.print < 0.999 && cur.plate > 0.5;
    slice.visible = printing && cur.solid > 0.5;
    if (slice.visible) {
      const pt = V(0, 0, clipZ).applyMatrix4(hero.group.matrixWorld);
      slice.position.set(heroHolder.position.x, pt.y + 0.002, heroHolder.position.z);
    }
    plate.visible = cur.plate > 0.01;
    plate.scale.setScalar(Math.max(0.0001, cur.plate));

    // Custom slot
    customHolder.visible = cur.custom > 0.01;
    customHolder.scale.setScalar(Math.max(0.0001, cur.custom));
    customHolder.position.set(...cur.customPos);
    customHolder.rotation.set(0.08, -0.35 + (motion ? Math.sin(t * 0.5) * 0.25 : 0), 0);

    // The collection: photos drift past, the NFC stand turns. Everything is placed relative to the
    // band between the heading and the rail, so it moves with the section when the page scrolls.
    universe.visible = cur.universe > 0.01;
    if (universe.visible) {
      camera.updateMatrixWorld();
      // Scroll arrives in wheel-sized steps; ease it so the drift and the turn stay smooth.
      spin = motion ? lerp(spin, p.uniV, 1 - Math.pow(0.004, dt)) : 0.35;
      const band = bandEl?.getBoundingClientRect();
      const bandH = band && band.height > 0 ? band.height : H * 0.35;
      const bandY = band && band.height > 0 ? band.top + bandH / 2 : H * 0.45;
      worldAtScreen(W / 2, bandY, 0, bandW);
      const S = PORTFOLIO.length * PHOTO_GAP;
      const drift = spin * S * 0.55 + (motion ? t * 0.06 : 0);
      for (const ph of photos) {
        if (!ph.mesh) continue;
        const speed = 1 / (1 + -ph.z * 0.12); // far cards drift slower: parallax
        const x = THREE.MathUtils.euclideanModulo(ph.x - drift * speed, S) - S / 2;
        const y = bandW.y + ph.y + (motion ? Math.sin(t * 0.5 + ph.phase) * 0.06 : 0);
        ph.mesh.position.set(x, y, ph.z);
        ph.mesh.rotation.set(0, -x * 0.03, ((ph.phase * 7) % 1 - 0.5) * 0.1 + (motion ? Math.sin(t * 0.3 + ph.phase) * 0.02 : 0));
        ph.shadow.position.set(x + 0.06, y - 0.12, ph.z - 0.05);
        ph.shadow.rotation.copy(ph.mesh.rotation);
        ph.mesh.material.opacity = cur.universe;
        ph.shadow.material.opacity = cur.universe;
      }
      // The stand fills ~80% of the band's height, in front of the photos, and turns 1¼ times
      // across the section.
      worldAtScreen(W / 2, bandY, 1.2, nfcHolder.position);
      const perPx = (2 * camera.position.distanceTo(nfcHolder.position) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / H;
      nfcHolder.scale.setScalar(Math.max(0.0001, (Math.min(bandH * 0.8, 340) * perPx / nfcHeight) * cur.universe));
      nfcHolder.rotation.set(0.06, -0.9 + spin * Math.PI * 2.5 + (motion ? Math.sin(t * 0.6) * 0.05 : 0), 0);
    }

    // Recurring layer chips
    floaters.group.visible = cur.floaters > 0.01;
    floaters.items.forEach((m, i) => {
      const h = m.userData.home;
      m.position.set(h.x, h.y + (motion ? Math.sin(t * 0.6 + m.userData.phase) * 0.15 : 0), h.z);
      if (motion) { m.rotation.y += dt * 0.15; m.rotation.x += dt * 0.07; }
      m.scale.setScalar(Math.max(0.0001, cur.floaters));
    });

    renderer.render(scene, camera);
    if (printer && cur.printer > 0.01) renderPrinter(dt, t);
  }

  /* ---------------- Second pass: the printer, inside its window ---------------- */
  const dir = V(), right = V(), up = V(), rel = V(), center = V(), UPW = V(0, 1, 0);
  const corners = Array.from({ length: 8 }, () => V());
  const ext = [0, 0, 0, 0];
  // Where the box's corners land on screen, in units of the half-frame (±1 = the window's edges).
  function extentsAt(d, tanH, tanV) {
    ext[0] = ext[2] = Infinity; ext[1] = ext[3] = -Infinity;
    for (const c of corners) {
      rel.subVectors(c, center);
      const zc = d - rel.dot(dir);
      const sx = rel.dot(right) / (zc * tanH), sy = rel.dot(up) / (zc * tanV);
      ext[0] = Math.min(ext[0], sx); ext[1] = Math.max(ext[1], sx);
      ext[2] = Math.min(ext[2], sy); ext[3] = Math.max(ext[3], sy);
    }
    return ext;
  }
  function renderPrinter(dt, t) {
    const r = stageEl.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= H || r.width < 10 || r.height < 10) return;
    const res = printer.update(dt, t, motion);
    if (hudLayer) hudLayer.textContent = `${res.layer} / ${res.total}`;
    if (hudPct) hudPct.textContent = `${res.pct}%`;

    // Narrow windows (phones) drop the spare spools so the printer itself stays large.
    const aspect = r.width / r.height;
    const wide = aspect > 1.25;
    printer.shelf.visible = wide;
    const box = wide ? fitWide : fitNarrow;
    box.getCenter(center);
    let i = 0;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners[i++].set(x, y, z);

    // The camera swings from the right towards the front as the window crosses the screen.
    const u = clamp((H - r.top) / (H + r.height));
    const az = (motion ? lerp(0.85, -0.1, u) : 0.45) + pointer.x * 0.1;
    const el = 0.32 - pointer.y * 0.05;
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    right.crossVectors(UPW, dir).normalize();
    up.crossVectors(dir, right);

    // Fit: the nearest distance at which the whole box stays inside 88% of the window.
    pcam.aspect = aspect;
    const tanV = Math.tan(THREE.MathUtils.degToRad(pcam.fov / 2)), tanH = tanV * aspect;
    const M = 0.88;
    let lo = box.getSize(rel).length() * 0.55, hi = 80;
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2;
      const e = extentsAt(mid, tanH, tanV);
      if (Math.max((e[1] - e[0]) / 2, (e[3] - e[2]) / 2) > M) lo = mid; else hi = mid;
    }
    const e = extentsAt(hi, tanH, tanV);
    pcam.position.copy(center).addScaledVector(dir, hi);
    pcam.lookAt(center);
    // Centre what the box covers on screen, not the box's middle (the view is from above).
    pcam.setViewOffset(r.width, r.height, ((e[0] + e[1]) / 2) * r.width / 2, -((e[2] + e[3]) / 2) * r.height / 2, r.width, r.height);

    const sx = Math.max(0, r.left), sy = Math.max(0, H - r.bottom);
    renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
    renderer.setScissor(sx, sy, Math.min(W, r.right) - sx, Math.min(H, H - r.top) - sy);
    renderer.setScissorTest(true);
    renderer.render(scene, pcam);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
  }

  const loop = new RenderLoop(renderer, { onFrame: frame });
  loop.start();
  // Images and fonts above can shift layout after load; let ScrollTrigger re-measure once.
  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  ScrollTrigger.refresh();
  return { renderer, scene, camera, p, dispose() { loop.dispose(); renderer.dispose(); ScrollTrigger.getAll().forEach(s => s.kill()); } };
}
