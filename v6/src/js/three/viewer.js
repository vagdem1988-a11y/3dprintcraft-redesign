// Interactive product viewer, used on product pages, the Στούντιο σχεδίασης and the NFC page.
//
// Input model (deliberate, see README "Touch"):
//   • horizontal drag turns the product; vertical swipes still scroll the page on phones
//     (the element has touch-action: pan-y, so the viewer never traps scrolling)
//   • arrow keys turn and tilt, + / − zoom, 0 resets — the canvas is focusable
//   • buttons for zoom, reset and the exploded view, all 44px
import * as THREE from 'three';
import { createRenderer, studioEnvironment, addStudioLights, shadowCatcher, RenderLoop, disposeObject, qualityTier } from './core.js';
import { buildModel, explode, recolour, MODELS } from './models.js';
import { reducedMotion, clamp, lerp } from '../lib/env.js';

export class ProductViewer {
  constructor(root, { model, options = {}, autoRotate = true, onBuilt } = {}) {
    this.root = root;
    this.modelId = model;
    this.options = options;
    this.autoRotate = autoRotate && !reducedMotion();
    this.onBuilt = onBuilt;
    this.yaw = -0.5; this.pitch = MODELS[model]?.view.pitch ?? 0.15;
    this.targetYaw = this.yaw; this.targetPitch = this.pitch;
    this.zoom = 1; this.targetZoom = 1;
    this.explodeAmt = 0; this.targetExplode = 0;
    this.lastInput = -10;
    this.buildToken = 0;
  }

  async init() {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    this.root.prepend(canvas);
    const tier = qualityTier();
    const r = this.renderer = createRenderer(canvas, { tier });
    this.scene = new THREE.Scene();
    this.scene.environment = studioEnvironment(r);
    this.scene.environmentIntensity = 0.55;
    this.lights = addStudioLights(this.scene, r);
    this.floor = shadowCatcher(14, 0.14);
    this.scene.add(this.floor);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 80);
    r.userData.onResize = () => this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.root);
    this.resize();
    this.bindInput();
    this.loop = new RenderLoop(r, { observe: this.root, onFrame: (dt, t) => this.frame(dt, t) });
    await this.setModel(this.modelId, this.options);
    this.loop.start();
    this.root.classList.add('is-ready');
    return this;
  }

  async setModel(id, options = {}) {
    const token = ++this.buildToken;
    const model = await buildModel(id, options);
    if (token !== this.buildToken) { disposeObject(model.group); return this.model; } // a newer build won the race
    if (this.model) { this.pivot.remove(this.model.group); disposeObject(this.model.group); }
    this.modelId = id; this.options = model.options; this.model = model;
    const g = model.group;
    // Models that do not stand on a base are centred; lift them so their shadow lands on the floor.
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3());
    if (box.min.y < -0.001) g.position.y = -box.min.y + 0.05;
    this.pivot.add(g);
    this.frameCamera(size);
    explode(model, this.explodeAmt);
    this.onBuilt?.(model);
    return model;
  }

  frameCamera(size) {
    const radius = Math.max(size.x, size.y, size.z) * 0.62;
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(0.6, this.camera.aspect);
    this.baseDist = (radius / Math.sin(fov / 2)) * (MODELS[this.modelId]?.view.dist ?? 1.25) / Math.min(1, aspect);
    this.lookY = size.y / 2 + 0.05;
  }

  recolour(role, colourId) { if (this.model) recolour(this.model, role, colourId); }
  setExplode(on) { this.targetExplode = on ? 1 : 0; this.poke(); }
  reset() { this.targetYaw = -0.5; this.targetPitch = MODELS[this.modelId]?.view.pitch ?? 0.15; this.targetZoom = 1; this.targetExplode = 0; this.poke(); }
  zoomBy(f) { this.targetZoom = clamp(this.targetZoom * f, 0.55, 1.6); this.poke(); }
  poke() { this.lastInput = performance.now() / 1000; }

  bindInput() {
    const el = this.root;
    let drag = null;
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, mouse: e.pointerType === 'mouse' };
      el.setPointerCapture?.(e.pointerId);
      this.poke();
    });
    el.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      this.targetYaw += dx * 0.01;
      if (drag.mouse) this.targetPitch = clamp(this.targetPitch + dy * 0.006, -0.35, 0.9); // touch: vertical belongs to page scroll
      this.poke();
    });
    const end = () => { drag = null; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => {
      if (!e.ctrlKey) return; // plain wheel scrolls the page; pinch-zoom on trackpads sends ctrlKey
      e.preventDefault(); this.zoomBy(e.deltaY > 0 ? 1.08 : 0.92);
    }, { passive: false });
    el.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'ArrowLeft') this.targetYaw -= 0.25;
      else if (k === 'ArrowRight') this.targetYaw += 0.25;
      else if (k === 'ArrowUp') this.targetPitch = clamp(this.targetPitch - 0.15, -0.35, 0.9);
      else if (k === 'ArrowDown') this.targetPitch = clamp(this.targetPitch + 0.15, -0.35, 0.9);
      else if (k === '+' || k === '=') this.zoomBy(0.88);
      else if (k === '-' || k === '_') this.zoomBy(1.12);
      else if (k === '0') this.reset();
      else return;
      e.preventDefault(); this.poke();
    });
  }

  resize() {
    const w = Math.max(1, this.root.clientWidth), h = Math.max(1, this.root.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.model) this.frameCamera(new THREE.Box3().setFromObject(this.model.group).getSize(new THREE.Vector3()));
  }

  frame(dt, t) {
    const k = reducedMotion() ? 1 : 1 - Math.pow(0.0015, dt); // frame-rate independent easing
    const idle = t - this.lastInput > 3 && performance.now() / 1000 - this.lastInput > 3;
    if (this.autoRotate && idle) this.targetYaw += dt * 0.25;
    this.yaw = lerp(this.yaw, this.targetYaw, k);
    this.pitch = lerp(this.pitch, this.targetPitch, k);
    this.zoom = lerp(this.zoom, this.targetZoom, k);
    const ex = lerp(this.explodeAmt, this.targetExplode, k);
    if (this.model && Math.abs(ex - this.explodeAmt) > 1e-4) { this.explodeAmt = ex; explode(this.model, ex); }
    const d = (this.baseDist || 6) * this.zoom;
    const ly = this.lookY || 0.8;
    this.camera.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, ly + Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d);
    this.camera.lookAt(0, ly, 0);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.loop?.dispose(); this.ro?.disconnect();
    if (this.model) disposeObject(this.model.group);
    this.renderer?.dispose();
  }
}

/** Builds the HUD (hint + buttons) for a viewer root and wires it up. */
export function attachViewerControls(root, viewer, { explodeLabel = 'Ανάλυση σε στρώσεις' } = {}) {
  const hud = document.createElement('div');
  hud.className = 'viewer-hud';
  hud.innerHTML = `
    <span class="viewer-hint">Σύρε οριζόντια ή χρησιμοποίησε τα βελάκια</span>
    <div class="viewer-tools">
      <button type="button" data-act="explode" aria-pressed="false" aria-label="${explodeLabel}" title="${explodeLabel}">◫</button>
      <button type="button" data-act="in" aria-label="Μεγέθυνση" title="Μεγέθυνση">+</button>
      <button type="button" data-act="out" aria-label="Σμίκρυνση" title="Σμίκρυνση">−</button>
      <button type="button" data-act="reset" aria-label="Επαναφορά προβολής" title="Επαναφορά">↺</button>
    </div>`;
  root.append(hud);
  hud.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'explode') { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); viewer.setExplode(on); }
    if (act === 'in') viewer.zoomBy(0.85);
    if (act === 'out') viewer.zoomBy(1.15);
    if (act === 'reset') { viewer.reset(); hud.querySelector('[data-act="explode"]').setAttribute('aria-pressed', 'false'); }
  });
}
