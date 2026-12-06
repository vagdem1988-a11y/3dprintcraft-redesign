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
  custom: 0, customPos: [1.6, -0.4, -1], universe: 0, uniOffset: 0, printer: 0, dark: 0, floaters: 1,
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
const universePose = u => ({ ...CUSTOM, cam: [0, 0.7, 12.5], look: [0, 0.2, 0], frameX: 0, frameY: -0.05, custom: 0, customPos: [-2, 1, -2], universe: 1, uniOffset: u, floaters: 0.2 });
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

/* ---------------- The printer (Scene 05), built in code ---------------- */
function buildPrinter() {
  const g = new THREE.Group();
  const frameMat = filament('graphite', { finish: 'matte' });
  const accent = filament('cobalt');
  const steel = filament('metal', { finish: 'metal' });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.2), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  box(3.3, 0.26, 2.7, frameMat, 0, 0.13, 0);
  box(0.13, 3.2, 0.13, frameMat, -1.5, 1.85, -0.2);
  box(0.13, 3.2, 0.13, frameMat, 1.5, 1.85, -0.2);
  box(3.13, 0.13, 0.13, frameMat, 0, 3.45, -0.2);
  const bed = box(2.4, 0.06, 2.2, filament('black', { finish: 'matte' }), 0, 0.34, 0);
  const gantry = new THREE.Group(); g.add(gantry);
  const beam = new THREE.Mesh(new RoundedBoxGeometry(3.0, 0.1, 0.12, 2, 0.02), steel); beam.position.z = -0.2; gantry.add(beam);
  const head = new THREE.Group(); gantry.add(head);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.42, 0.32, 2, 0.05), frameMat); body.castShadow = true; head.add(body);
  const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.37, 0.06, 0.33, 2, 0.02), accent); stripe.position.y = 0.08; head.add(stripe);
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 16), steel); nozzle.rotation.x = Math.PI; nozzle.position.y = -0.27; head.add(nozzle);
  head.position.z = -0.05;

  // The object being printed: a ribbed vase, printed in one continuous spiral ("vase mode").
  const H = 1.5, pts = [];
  for (let i = 0; i <= 120; i++) { const t = i / 120; pts.push(new THREE.Vector2(0.28 + 0.34 * Math.sin(t * Math.PI * 0.85 + 0.25) + 0.01 * Math.sin(t * 160), t * H)); }
  pts.unshift(new THREE.Vector2(0, 0));
  const clip = new THREE.Plane(V(0, -1, 0), 0);
  const vaseMat = filament('cobalt', { clip: [clip] });
  const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), vaseMat);
  vase.castShadow = true; vase.position.y = 0.37;
  bed.add(vase); vase.position.set(0, 0.03, 0);

  // Filament spools: the material presentation.
  const spool = colour => {
    const s = new THREE.Group();
    const flange = new THREE.CylinderGeometry(0.48, 0.48, 0.04, 48);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 48), filament(colour, { finish: 'matte' }));
    const f1 = new THREE.Mesh(flange, filament('black', { finish: 'matte' })); f1.position.y = 0.17;
    const f2 = f1.clone(); f2.position.y = -0.17;
    s.add(core, f1, f2); s.rotation.x = Math.PI / 2;
    s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return s;
  };
  const top = spool('cobalt'); top.position.set(1.0, 3.95, -0.2); top.rotation.set(0, Math.PI / 2, 0); top.rotateX(Math.PI / 2); g.add(top);
  const spools = ['stone', 'graphite', 'cobalt'].map((c, i) => { const s = spool(c); s.position.set(-2.6 + i * 0.05, 0.48 + i * 0.0, 1.1 - i * 1.05); s.rotation.set(0, 0.4, Math.PI / 2); g.add(s); return s; });

  // Filament path from the top spool to the head.
  const lineGeo = new THREE.BufferGeometry().setFromPoints([V(), V(), V()]);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x2f5bff }));
  g.add(line);

  let printing = 0; // seconds into the current print
  const CYCLE = 15, N = 240;
  const tmp = V();
  return {
    group: g, spools,
    update(dt, t, animate) {
      if (animate) printing = (printing + dt) % (CYCLE + 1.5);
      else printing = CYCLE * 0.62; // reduced motion: a still frame, mid-print
      const p = clamp(printing / CYCLE);
      const h = p * H;
      const theta = t * 5.2;
      const r = 0.28 + 0.34 * Math.sin(p * Math.PI * 0.85 + 0.25);
      bed.position.z = animate ? Math.sin(theta) * r : 0.2;
      head.position.x = animate ? Math.cos(theta) * r : r;
      gantry.position.y = 0.34 + 0.03 + h + 0.4;
      vase.localToWorld(tmp.set(0, h, 0));
      clip.constant = tmp.y;
      top.rotation.y += animate ? dt * 0.6 : 0;
      const a = top.position.clone().add(V(-0.2, -0.3, 0));
      const b = head.position.clone().add(V(0, 0.25, 0)); gantry.localToWorld(b); g.worldToLocal(b);
      const pos = lineGeo.attributes.position;
      pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, (a.x + b.x) / 2, a.y + 0.15, (a.z + b.z) / 2); pos.setXYZ(2, b.x, b.y, b.z);
      pos.needsUpdate = true;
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

  /* --- Product universe (Scene 04), built when the visitor gets close --- */
  const universe = new THREE.Group();
  scene.add(universe);
  const railCards = [...document.querySelectorAll('[data-rail-card]')];
  const uniSlots = [];
  let universeBuilt = false;
  async function buildUniverse() {
    if (universeBuilt) return; universeBuilt = true;
    const ids = railCards.map(c => c.dataset.model).filter(Boolean);
    let i = 0;
    for (const card of railCards) {
      const id = card.dataset.model;
      if (!id) { uniSlots.push(null); continue; }
      const opts = JSON.parse(card.dataset.modelOptions || '{}');
      const m = await buildModel(id, opts);
      if (m.light) m.light.parent.remove(m.light); // keep one lighting setup: no extra lights in the shared scene
      const box = new THREE.Box3().setFromObject(m.group), size = box.getSize(V());
      m.group.position.sub(box.getCenter(V()));
      const holder = new THREE.Group();
      holder.add(m.group);
      holder.scale.setScalar(2.1 / Math.max(size.x, size.y, size.z));
      holder.userData.base = V(i * 3.1, (i % 2 ? 0.25 : -0.15), i % 2 ? -1.6 : 0);
      holder.userData.phase = i * 0.9;
      universe.add(holder);
      uniSlots.push(holder);
      i++;
    }
    universe.userData.count = ids.length;
  }

  /* --- Printer (Scene 05), built lazily too --- */
  let printer = null;
  const printerHolder = new THREE.Group();
  scene.add(printerHolder);
  function ensurePrinter() { if (!printer) { printer = buildPrinter(); printerHolder.add(printer.group); printerHolder.position.set(0, -1.45, 0); } }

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
  const p = { toLayers: 0, layers: 0, toCustom: 0, custom: 0, toUniverse: 0, uni: 0, toMaking: 0, making: 0, toLoop: 0 };
  const motion = !reducedMotion();
  const q = v => (motion ? v : v > 0.5 ? 1 : 0); // reduced motion: jump between key poses, never glide
  const track = (sel, start, end, key, extra = {}) => ScrollTrigger.create({ trigger: sel, start, end, ...extra, onUpdate: s => { p[key] = q(s.progress); extra.onUpdate?.(s); }, onRefresh: s => { p[key] = q(s.progress); } });

  track('#scene-layers', 'top bottom', 'top top', 'toLayers');
  track('#scene-layers', 'top top', 'bottom bottom', 'layers', { onUpdate: s => updateLayerUi(s.progress) });
  track('#scene-custom', 'top bottom', 'top top', 'toCustom', { onUpdate: s => { if (s.progress > 0.2) buildUniverse(); } });
  track('#scene-custom', 'top top', 'bottom bottom', 'custom', { onUpdate: s => setCustomStep(Math.min(2, Math.floor(s.progress * 3))) });
  track('#scene-universe', 'top bottom', 'top top', 'toUniverse', { onUpdate: s => { buildUniverse(); if (s.progress > 0.5) ensurePrinter(); } });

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
  const cur = structuredClone(HERO);
  const bg = new THREE.Color();
  const tmpM = new THREE.Matrix4();
  await showCustom(0); customStep = 0;

  function frame(dt, t) {
    const desktop = isDesktop();
    let target = HERO;
    target = mix(target, layersPose(p.layers), p.toLayers);
    target = mix(target, CUSTOM, p.toCustom);
    target = mix(target, universePose(p.uni), p.toUniverse);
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

    // Universe
    universe.visible = cur.universe > 0.01;
    if (universe.visible) {
      const n = Math.max(1, universe.userData.count || 1);
      const focus = cur.uniOffset * (n - 1);
      uniSlots.filter(Boolean).forEach((h, i) => {
        const b = h.userData.base;
        const d = i - focus;
        h.position.set(d * 3.1, b.y + (motion ? Math.sin(t * 0.7 + h.userData.phase) * 0.08 : 0), b.z - Math.abs(d) * 0.6);
        h.rotation.y = (motion ? t * 0.25 : 0) + h.userData.phase;
        const near = 1 - Math.min(1, Math.abs(d));
        h.children[0].scale.setScalar((0.85 + near * 0.25) * cur.universe);
      });
    }

    // Printer
    printerHolder.visible = cur.printer > 0.01;
    if (printer && printerHolder.visible) {
      printerHolder.scale.setScalar(Math.max(0.0001, cur.printer));
      const r = printer.update(dt, t, motion);
      if (hudLayer) hudLayer.textContent = `${r.layer} / ${r.total}`;
      if (hudPct) hudPct.textContent = `${r.pct}%`;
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
  }

  const loop = new RenderLoop(renderer, { onFrame: frame });
  loop.start();
  // Images and fonts above can shift layout after load; let ScrollTrigger re-measure once.
  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  ScrollTrigger.refresh();
  return { renderer, scene, camera, p, dispose() { loop.dispose(); renderer.dispose(); ScrollTrigger.getAll().forEach(s => s.kill()); } };
}
