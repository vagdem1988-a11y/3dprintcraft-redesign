// Renderer, lighting and render-loop plumbing shared by every 3D view on the site.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Quality tier, decided once per page from what the device tells us.
 *   high — desktop-class: antialiasing, soft shadows, pixel ratio up to 2
 *   mid  — most phones: shadows on, pixel ratio up to 1.5
 *   low  — data saver, few CPU cores or little memory: no shadows, pixel ratio 1
 * The loop below can still step down at runtime if frames get slow.
 */
export function qualityTier() {
  const nav = navigator;
  const saveData = nav.connection?.saveData;
  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory || 4;
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (saveData || cores <= 2 || memory <= 2) return 'low';
  if (coarse || cores <= 4) return 'mid';
  return 'high';
}

const TIER = {
  high: { dpr: 2, antialias: true, shadows: true, shadowSize: 1024 },
  mid: { dpr: 1.5, antialias: true, shadows: true, shadowSize: 512 },
  low: { dpr: 1, antialias: false, shadows: false, shadowSize: 256 },
};

export function createRenderer(canvas, { tier = qualityTier(), alpha = true } = {}) {
  const t = TIER[tier];
  const renderer = new THREE.WebGLRenderer({ canvas, alpha, antialias: t.antialias, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = t.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true; // used for the layer-by-layer "printing" reveal
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.dpr));
  // WebGLRenderer, unlike Object3D, has no userData of its own: give it one for our bookkeeping.
  renderer.userData = { tier, settings: t };
  return renderer;
}

const envCache = new WeakMap();
/** A soft studio reflection map, generated in code (no HDR download). One per renderer. */
export function studioEnvironment(renderer) {
  if (envCache.has(renderer)) return envCache.get(renderer);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  envCache.set(renderer, env);
  return env;
}

/** Key + fill + cool rim. Only the key light casts shadows (one shadow map per scene). */
export function addStudioLights(scene, renderer) {
  const s = renderer.userData.settings;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8d96, 0.9);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff6ea, 2.2);
  key.position.set(3.5, 6, 5);
  if (s.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(s.shadowSize, s.shadowSize);
    key.shadow.camera.left = -4; key.shadow.camera.right = 4;
    key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
    key.shadow.camera.near = 1; key.shadow.camera.far = 20;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
  }
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db0ff, 1.1);
  rim.position.set(-5, 2, -4);
  scene.add(rim);
  return { hemi, key, rim };
}

/** An invisible floor that only shows the shadow — objects look placed, not pasted. */
export function shadowCatcher(size = 12, opacity = 0.16) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity, color: 0x252831 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

export function disposeObject(root) {
  root.traverse(node => {
    node.geometry?.dispose();
    const m = node.material;
    if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach(mat => { if (!mat.userData.shared) mat.dispose(); });
  });
}

/**
 * Render loop that only runs while the canvas is on screen and the tab is visible,
 * and lowers the pixel ratio if the device cannot keep up (adaptive quality).
 */
export class RenderLoop {
  constructor(renderer, { onFrame, observe }) {
    this.renderer = renderer;
    this.onFrame = onFrame;
    this.visible = !observe;
    this.running = false;
    // Plain timing (THREE.Clock is deprecated): elapsed time only advances while the loop runs.
    this.last = 0;
    this.elapsed = 0;
    this.samples = [];
    this.minDpr = 1;
    this.frames = 0;
    if (observe) {
      this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.sync(); }, { rootMargin: '120px' });
      this.io.observe(observe);
    }
    this.onVis = () => this.sync();
    document.addEventListener('visibilitychange', this.onVis);
  }
  sync() {
    const should = this.visible && !document.hidden;
    if (should && !this.running) { this.running = true; this.last = performance.now(); this.renderer.setAnimationLoop(() => this.tick()); }
    if (!should && this.running) { this.running = false; this.renderer.setAnimationLoop(null); }
  }
  start() { this.sync(); }
  tick() {
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.elapsed += dt;
    this.frames++;
    this.onFrame(dt, this.elapsed);
    this.adapt(dt);
  }
  adapt(dt) {
    // Sample 90 frames after a short warm-up; if the median frame is slower than ~40fps, step down.
    if (this.frames < 30) return;
    this.samples.push(dt);
    if (this.samples.length < 90) return;
    const sorted = [...this.samples].sort((a, b) => a - b);
    const median = sorted[45];
    this.samples.length = 0;
    const r = this.renderer;
    const dpr = r.getPixelRatio();
    if (median > 1 / 40 && dpr > this.minDpr) {
      r.setPixelRatio(Math.max(this.minDpr, dpr - 0.25));
      r.userData.onResize?.();
      r.userData.downgrades = (r.userData.downgrades || 0) + 1;
    }
  }
  dispose() {
    this.io?.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    this.renderer.setAnimationLoop(null);
  }
}
