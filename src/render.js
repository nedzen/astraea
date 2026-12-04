// 2/3/14. Renderer, scene, environment, bloom (ASTRAEA module split)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { state, up } from './state.js';

const app = document.getElementById('app');
export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
// adaptive pixel-ratio guard: drop DPR (and bloom quality tier) if the GPU can't keep up
let fpsFrames = 0, fpsTime = performance.now(), dprStep = 0, qualityTier = 0;
export function adaptiveDPR() {
  fpsFrames++;
  const now = performance.now();
  if (now - fpsTime >= 2000) {
    const fps = fpsFrames / ((now - fpsTime) / 1000);
    fpsFrames = 0; fpsTime = now;
    if (fps < 45 && dprStep < 2) {
      dprStep++;
      applyRenderSize(Math.max(1, Math.min(devicePixelRatio, 2) - dprStep * 0.5));
      qualityTier = Math.max(qualityTier, dprStep); // bloom drops at tier 1+
    } else if (fps > 56 && dprStep > 0) {
      dprStep--;
      applyRenderSize(Math.min(devicePixelRatio, 2) - dprStep * 0.5);
      qualityTier = dprStep;
    }
  }
}
function applyRenderSize(dpr) {
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  if (typeof bloomComposer !== 'undefined' && bloomComposer) {
    bloomComposer.setPixelRatio(dpr); bloomComposer.setSize(innerWidth, innerHeight);
    finalComposer.setPixelRatio(dpr); finalComposer.setSize(innerWidth, innerHeight);
  }
}
renderer.setClearColor(0x05050f, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; // NeutralToneMapping needs r162+; r160 locked by D6
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05050f, 0.0011);

export const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 20000);
camera.position.set(0, 42, 260);

const sun = new THREE.DirectionalLight(0xfff2d9, 2.4);
sun.position.set(180, 120, 100);
scene.add(sun);
scene.add(new THREE.AmbientLight(0x3a4a7a, 1.1));

export const starCount = 4200;
const starGeo = new THREE.BufferGeometry();
const pos = new Float32Array(starCount * 3);
const col = new Float32Array(starCount * 3);
const palette = ['#ffffff', '#aaddff', '#ffd9a0', '#c9b3ff'].map(c => new THREE.Color(c));
for (let i = 0; i < starCount; i++) {
  const r = 900 + Math.random() * 5000;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  pos[i*3]   = r * Math.sin(phi) * Math.cos(theta);
  pos[i*3+1] = r * Math.cos(phi) * 0.6;
  pos[i*3+2] = r * Math.sin(phi) * Math.sin(theta);
  const c = palette[(Math.random() * palette.length) | 0];
  col[i*3] = c.r; col[i*3+1] = c.g; col[i*3+2] = c.b;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
export const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.9, vertexColors: true, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false }));
scene.add(stars);

export function nebulaTexture(inner, outer) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, inner); grad.addColorStop(0.4, outer); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
}
export const glowTexCyan = nebulaTexture('#dffaff', '#3d8fff');
export const nebulas = [];
[['#8ef0ff', '#1a3d6a', 620, 60, -900], ['#c39bff', '#3a1f5a', 520, -90, -720], ['#ff9adf', '#4a1f3d', 480, 130, -760]].forEach(([i, o, size, y, z]) => {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebulaTexture(i, o), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  m.position.set((Math.random() - 0.5) * 900, y, z);
  m.scale.set(size, size, 1);
  scene.add(m); nebulas.push(m);
});
// midtone backdrop plate — low-contrast slate behind the play layer (spec item 7)
const backdropPlate = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebulaTexture('#26304a', '#101828'), depthWrite: false, transparent: true, opacity: 0.2 }));
backdropPlate.position.set(0, 0, -1400);
backdropPlate.scale.set(1600, 1600, 1);
scene.add(backdropPlate);
const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 32), new THREE.MeshBasicMaterial({ color: 0xfff2d9 }));
scene.add(sunMesh);
export const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebulaTexture('#fff6d8', '#ffcc66'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
sunGlow.scale.set(320, 320, 1);
scene.add(sunGlow);

const planetSpecs = [
  { size: 9,  dist: 130, speed: 0.46, tilt: 0.3, color: 0xc9b39a },
  { size: 15, dist: 200, speed: 0.32, tilt: 0.5, color: 0xf2d19a },
  { size: 17, dist: 300, speed: 0.22, tilt: 0.4, color: 0x3fa7ff },
  { size: 12, dist: 420, speed: 0.17, tilt: 0.25, color: 0xff7a4d },
  { size: 34, dist: 580, speed: 0.11, tilt: 0.15, color: 0xe8b86a, ring: true },
];
export const planets = [];
planetSpecs.forEach(p => {
  const pivot = new THREE.Group(); scene.add(pivot);
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(p.size, 48, 48),
    new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.85, metalness: 0.1 })
  );
  mesh.position.set(p.dist, 0, 0); mesh.rotation.z = p.tilt;
  pivot.add(mesh);
  const orbit = new THREE.Mesh(new THREE.RingGeometry(p.dist - 0.35, p.dist + 0.35, 180),
    new THREE.MeshBasicMaterial({ color: 0x4a5a85, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
  orbit.rotation.x = -Math.PI / 2; scene.add(orbit);
  if (p.ring) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(p.size * 1.25, p.size * 2.2, 96),
      new THREE.MeshBasicMaterial({ color: 0xe8d9a0, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    ring.rotation.x = Math.PI / 2.35; mesh.add(ring);
  }
  planets.push({ pivot, mesh, speed: p.speed });
});

// corridor rails — faint lane boundary so the play volume reads as a corridor
export const CORR_X = 76, CORR_Y = 46;
{
  const railMat = new THREE.LineBasicMaterial({ color: 0x8ef0ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = [];
  [[-CORR_X, -CORR_Y], [CORR_X, -CORR_Y], [-CORR_X, CORR_Y], [CORR_X, CORR_Y]].forEach(([x, y]) => {
    pts.push(new THREE.Vector3(x, y, 30), new THREE.Vector3(x, y, -560));
  });
  const railGeo = new THREE.BufferGeometry().setFromPoints(pts);
  scene.add(new THREE.LineSegments(railGeo, railMat));
}

export const BLOOM_LAYER = 1;
export function bloomify(obj) { obj.traverse(o => o.layers.enable(BLOOM_LAYER)); return obj; }

let bloomComposer = null, finalComposer = null, bloomPass = null, renderScene = null;
const bloomLayer = new THREE.Layers();
bloomLayer.set(BLOOM_LAYER);
const darkMats = {
  mesh: new THREE.MeshBasicMaterial({ color: 0x000000, depthWrite: false, depthTest: false }),
  sprite: new THREE.SpriteMaterial({ color: 0x000000, depthWrite: false, depthTest: false }),
  points: new THREE.PointsMaterial({ color: 0x000000, size: 0.001, depthWrite: false, depthTest: false }),
  line: new THREE.LineBasicMaterial({ color: 0x000000, depthWrite: false, depthTest: false }),
};
const savedMats = new Map();
function darkenNonBloomed(obj) {
  if (!(obj.isMesh || obj.isSprite || obj.isPoints || obj.isLine)) return;
  if (bloomLayer.test(obj.layers) === false && savedMats.get(obj.uuid) === undefined) {
    savedMats.set(obj.uuid, obj.material);
    obj.material = obj.isMesh ? darkMats.mesh : obj.isSprite ? darkMats.sprite : obj.isPoints ? darkMats.points : darkMats.line;
  }
}
function restoreMaterial(obj) {
  const m = savedMats.get(obj.uuid);
  if (m !== undefined) { obj.material = m; savedMats.delete(obj.uuid); }
}
export function buildBloom() {
  renderScene = new RenderPass(scene, camera);
  bloomComposer = new EffectComposer(renderer); // r160 default target type: HalfFloatType
  bloomComposer.renderToScreen = false;
  bloomComposer.addPass(renderScene);
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.9, 0.45, 0.55);
  bloomComposer.addPass(bloomPass);
  const mixPass = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { baseTexture: { value: null }, bloomTexture: { value: bloomComposer.renderTarget2.texture } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv; void main() { gl_FragColor = texture2D(baseTexture, vUv) + vec4(1.0) * texture2D(bloomTexture, vUv); }',
    defines: {},
  }), 'baseTexture');
  mixPass.needsSwap = true;
  finalComposer = new EffectComposer(renderer);
  finalComposer.addPass(renderScene);
  finalComposer.addPass(mixPass);
  finalComposer.addPass(new OutputPass());
  syncComposerSizes();
}
export function syncComposerSizes() {
  if (!bloomComposer) return;
  const dpr = renderer.getPixelRatio();
  bloomComposer.setPixelRatio(dpr); bloomComposer.setSize(innerWidth, innerHeight);
  finalComposer.setPixelRatio(dpr); finalComposer.setSize(innerWidth, innerHeight);
}
export function renderFrame() {
  if (bloomComposer && state.bloomOn && qualityTier === 0) {
    scene.traverse(darkenNonBloomed);
    bloomComposer.render();
    scene.traverse(restoreMaterial);
    finalComposer.render();
  } else {
    renderer.render(scene, camera);
  }
}
