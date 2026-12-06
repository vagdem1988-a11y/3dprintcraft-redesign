// Browser side of tools/render-models.mjs: mounts the real ProductViewer (same code the site uses)
// so every still image is the same geometry a visitor sees in 3D. Bundled on the fly, never shipped.
import { ProductViewer } from '../src/js/three/viewer.js';

window.renderModel = async (id, options = {}) => {
  const root = document.getElementById('stage');
  root.replaceChildren();
  const v = new ProductViewer(root, { model: id, options, autoRotate: false });
  await v.init();
  // Let the camera ease settle: the viewer lerps toward its target every frame.
  await new Promise(r => setTimeout(r, 1800));
  window.__viewer = v;
  return { sizeMm: v.model.sizeMm };
};
window.disposeModel = () => window.__viewer?.dispose?.();
