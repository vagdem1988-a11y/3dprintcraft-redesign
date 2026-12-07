// Browser side of tools/render-favicon.mjs. Builds the logo badge as a real 3D coin with
// Three.js and bakes one spin into still frames; GSAP supplies the easing curve of the spin.
// Bundled on the fly, never shipped: the site only swaps the finished frames.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

window.bakeCoin = async ({ disc, size, frames, ease }) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // keep the logo's own colours
  document.body.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const tex = await new THREE.TextureLoader().loadAsync(disc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  // The coin: a short cylinder (badge face front and back) with a rounded cobalt rim.
  const R = 1, D = 0.16, rimTube = D / 2;
  const coin = new THREE.Group();
  // The back face shows the same badge; seen after a half turn it would be upside down, so it
  // gets its own copy of the texture turned 180°.
  const back = tex.clone(); back.center.set(0.5, 0.5); back.rotation = Math.PI;
  // Faces are unlit so the logo keeps its exact brand colours; the spin loop shades them by
  // hand as they turn away from the viewer.
  const face = map => new THREE.MeshBasicMaterial({ map });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2f5bff, roughness: 0.28, metalness: 0.6, envMapIntensity: 0.9 });
  const capR = R - rimTube * 0.6;
  const geo = new THREE.CylinderGeometry(capR, capR, D, 128, 1, false);
  // A cylinder's cap maps texture-right to −y and texture-up to +x once its axis is turned to
  // face the camera; a further quarter turn about z puts texture-right → +x, texture-up → +y.
  geo.rotateX(Math.PI / 2); geo.rotateZ(Math.PI / 2);
  const body = new THREE.Mesh(geo, [rimMat, face(tex), face(back)]);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R - rimTube, rimTube, 24, 128), rimMat);
  coin.add(body, rim);
  scene.add(coin);

  // Lights for the metallic rim only.
  const key = new THREE.DirectionalLight(0xffffff, 0.55); key.position.set(-2, 3, 4);
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.5));

  // Orthographic camera, framed so the coin's edge almost touches the icon's edge.
  const cam = new THREE.OrthographicCamera(-1.04, 1.04, 1.04, -1.04, 0.1, 10);
  cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0);

  const curve = gsap.parseEase(ease);
  const out = [];
  for (let i = 0; i < frames; i++) {
    const t = frames === 1 ? 0 : i / frames;      // last frame stops one step short of 360°
    coin.rotation.y = curve(t) * Math.PI * 2;
    coin.rotation.x = -0.12;                      // a slight tilt, so the rim reads as 3D
    const facing = Math.abs(Math.cos(coin.rotation.y)); // 1 = face-on, 0 = edge-on
    body.material[1].color.setScalar(0.55 + 0.45 * facing);
    body.material[2].color.setScalar(0.55 + 0.45 * facing);
    renderer.render(scene, cam);
    out.push(renderer.domElement.toDataURL('image/png'));
  }
  renderer.dispose(); pmrem.dispose(); renderer.domElement.remove();
  return out;
};
