// Filament materials. Colours come from data/products.json, the same list the shop shows,
// so a swatch on a product page and the 3D model can never disagree.
import * as THREE from 'three';
import catalogue from '../../../data/products.json';

export const COLOURS = Object.fromEntries(catalogue.colours.map(c => [c.id, c]));
export const colourHex = id => COLOURS[id]?.hex || id;

/**
 * FDM layer lines as a tiny generated bump texture: 0.2 mm ridges you only notice up close,
 * the way a real print catches raking light. Shared by every filament material.
 */
let layerBump;
function layerLines() {
  if (layerBump) return layerBump;
  const h = 64;
  const data = new Uint8Array(4 * h);
  for (let y = 0; y < h; y++) {
    const v = 128 + 110 * Math.sin((y / h) * Math.PI * 2 * 8); // 8 ridges per tile
    data.set([v, v, v, 255], y * 4);
  }
  layerBump = new THREE.DataTexture(data, 1, h);
  layerBump.wrapS = layerBump.wrapT = THREE.RepeatWrapping;
  layerBump.repeat.set(1, 4.5); // world-UV based: ~0.22 mm per ridge at 1 unit = 25 mm
  layerBump.needsUpdate = true;
  return layerBump;
}

const cache = new Map();
// THREE.Plane has no id of its own. Give each one a number, so two clipped materials of the same
// colour (the hero keychain and the printer's vase, say) never share one plane by accident.
const planeIds = new WeakMap();
let planeSeq = 0;
const planeId = p => { if (!planeIds.has(p)) planeIds.set(p, ++planeSeq); return planeIds.get(p); };
/**
 * @param {string} id    colour id from the catalogue, or a hex string
 * @param {object} opts  { finish: 'matte'|'satin'|'metal'|'glow', clip: Plane[] }
 */
export function filament(id, { finish = 'satin', clip = null, opacity = 1 } = {}) {
  const key = `${id}|${finish}|${clip ? clip.map(planeId).join() : ''}|${opacity}`;
  if (cache.has(key)) return cache.get(key);
  const hex = colourHex(id);
  let mat;
  if (finish === 'metal') {
    mat = new THREE.MeshStandardMaterial({ color: 0xc9ccd3, metalness: 1, roughness: 0.28 });
  } else if (finish === 'glow') {
    // Translucent lamp shade: warm emission stands in for light passing through thin walls.
    mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75, emissive: 0xffc98a, emissiveIntensity: 0.55, side: THREE.DoubleSide });
  } else {
    mat = new THREE.MeshPhysicalMaterial({
      color: hex, roughness: finish === 'matte' ? 0.78 : 0.52, metalness: 0,
      clearcoat: finish === 'matte' ? 0 : 0.18, clearcoatRoughness: 0.55,
      bumpMap: layerLines(), bumpScale: 0.6,
    });
  }
  if (clip) { mat.clippingPlanes = clip; mat.clipShadows = true; }
  if (opacity < 1) { mat.transparent = true; mat.opacity = opacity; }
  mat.userData.shared = true;
  mat.userData.colourId = id;
  cache.set(key, mat);
  return mat;
}

/** A private (unshared) copy, for meshes whose colour or opacity the page changes live. */
export function ownFilament(id, opts) {
  const m = filament(id, opts).clone();
  // Material.clone() deep-copies clipping planes. The print reveal moves the ORIGINAL plane each
  // frame, so the copy must point at the same live array, or it clips at a frozen position.
  if (opts?.clip) m.clippingPlanes = opts.clip;
  m.userData.shared = false;
  return m;
}

export function setColour(material, id) {
  material.color.set(colourHex(id));
  material.userData.colourId = id;
}

/** Wire "digital model" look used in the Digital → Physical scene. */
export function ghost(color = 0x2f5bff) {
  return new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.35, depthWrite: false });
}
