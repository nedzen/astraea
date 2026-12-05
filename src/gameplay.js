// 6/9/10/11/12/16. Ship, feedback, enemies, waves, combat, resources (ASTRAEA module split)
import * as THREE from 'three';
import { state, up, stats, taken, keys, pointer, chainWindow, multOf } from './state.js';
import { sfx } from './audio.js';
import { damageFlash, reticle, hudScore, gBestHud, hudWave, hudLives, bossBarEl, bossNameEl, bannerEl, upgradeOverlay, uCardsEl, summaryOverlay, sNewBest, sScore, sStats } from './dom.js';
import { scene, camera, stars, nebulaTexture, glowTexCyan, nebulas, sunGlow, planets, CORR_X, CORR_Y, BLOOM_LAYER, bloomify } from './render.js';


export const shipGroup = new THREE.Group();
const hullMat = new THREE.MeshStandardMaterial({ color: 0xdde6f5, emissive: 0x16202e, emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.85 });
const accentMat = new THREE.MeshStandardMaterial({ color: 0x8ef0ff, emissive: 0x0a3a4a, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.65 });
const canopyMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x06304a, emissiveIntensity: 1.0, roughness: 0.06, metalness: 0.9, transparent: true, opacity: 0.8 });

const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 4.4, 20), hullMat);
fuselage.rotation.x = Math.PI / 2; fuselage.position.z = 0.4;
shipGroup.add(fuselage);
const nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.2, 20), accentMat);
nose.rotation.x = Math.PI / 2; nose.position.z = -3.15;
shipGroup.add(nose);
const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 18), canopyMat);
canopy.position.set(0, 0.58, -1.1); canopy.scale.set(1, 0.62, 2.1);
shipGroup.add(canopy);
const wingGeo = new THREE.BoxGeometry(2.7, 0.11, 1.5);
const wingL = new THREE.Mesh(wingGeo, hullMat);
wingL.position.set(-1.82, 0, 1.55); wingL.rotation.y = 0.52; wingL.rotation.z = 0.1;
const wingR = new THREE.Mesh(wingGeo, hullMat);
wingR.position.set(1.82, 0, 1.55); wingR.rotation.y = -0.52; wingR.rotation.z = -0.1;
shipGroup.add(wingL, wingR);
const tipGeo = new THREE.SphereGeometry(0.15, 10, 10);
const tipL = new THREE.Mesh(tipGeo, accentMat); tipL.position.set(-3.1, 0, 2.15);
const tipR = tipL.clone(); tipR.position.x = 3.1;
shipGroup.add(tipL, tipR);
const podGeo = new THREE.CylinderGeometry(0.4, 0.46, 1.7, 14);
const podL = new THREE.Mesh(podGeo, hullMat); podL.rotation.x = Math.PI / 2; podL.position.set(-0.78, -0.36, 2.25);
const podR = podL.clone(); podR.position.x = 0.78;
const nozzleGeo = new THREE.TorusGeometry(0.32, 0.09, 8, 18);
const nozzleL = new THREE.Mesh(nozzleGeo, accentMat); nozzleL.position.set(-0.78, -0.36, 3.05);
const nozzleR = nozzleL.clone(); nozzleR.position.x = 0.78;
shipGroup.add(podL, podR, nozzleL, nozzleR);
const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 1.3), hullMat);
fin.position.set(0, 0.78, 1.95); fin.rotation.x = 0.28;
shipGroup.add(fin);
const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.32), accentMat);
finTip.position.set(0, 1.38, 2.05); finTip.rotation.x = 0.28;
shipGroup.add(finTip);

export const engineGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexCyan, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.72 }));
engineGlow.position.set(0, -0.32, 3.35); engineGlow.scale.set(2.1, 2.1, 1); shipGroup.add(engineGlow);
export const engineLight = new THREE.PointLight(0x66ccff, 12, 22);
engineLight.position.set(0, -0.3, 2.6); shipGroup.add(engineLight);

export const shieldBubble = new THREE.Mesh(
  new THREE.SphereGeometry(4.7, 24, 24),
  new THREE.MeshBasicMaterial({ color: 0xc39bff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
);
shieldBubble.visible = false; shipGroup.add(shieldBubble);
export const muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexCyan, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
muzzleFlash.position.set(0, 0, -4.4); muzzleFlash.scale.set(3, 3, 1); muzzleFlash.visible = false;
shipGroup.add(muzzleFlash);
bloomify(engineGlow); bloomify(shieldBubble); bloomify(muzzleFlash);

export const ship = { group: shipGroup, x: 0, y: 0, vx: 0, vy: 0, roll: 0, pitch: 0, yaw: 0 };
shipGroup.position.set(0, 0, 0);
scene.add(shipGroup);

export const aim = new THREE.Vector3(0, 0, -240);
export const aimRay = new THREE.Vector3(0, 0, -1); // camera→cursor direction, refreshed every tick
const _ray = new THREE.Vector3();
export function updateAim() {
  // pointer.y is screen-space (y-down); unproject wants NDC (y-up) — negate it.
  // legacy-v1 had the same flip (`pointer.y * -60`); the module split dropped the
  // sign, mirroring vertical aim: bullets flew opposite the reticle.
  _ray.set(pointer.x, -pointer.y, 0.5).unproject(camera);
  _ray.sub(camera.position).normalize();
  aimRay.copy(_ray);
  const t = (-240 - camera.position.z) / _ray.z;
  aim.copy(camera.position).addScaledVector(_ray, Math.max(10, t));
}

export function hitStop(ms) { state.freezeUntil = Math.max(state.freezeUntil, performance.now() + ms); }
export function slowMo(scale, ms) { state.timeScale = scale; state.slowUntil = performance.now() + ms; }
const shakeDir = new THREE.Vector3(1, 0, 0);
// shake language: player hurt 1.5 > boss kill 1.2 > elite 0.55 > normal kill 0.3 > pickup 0.12 > muzzle 0.04
export function addShake(amp, fromPos) {
  state.shakeAmp = Math.min(2.4, state.shakeAmp + amp);
  if (fromPos) shakeDir.copy(shipGroup.position).sub(fromPos).setZ(0).normalize();
}

export function spawnPopup(worldPos, text, cls) {
  const v = worldPos.clone().project(camera);
  if (v.z > 1 || v.z < -1) return;
  const x = (v.x * 0.5 + 0.5) * innerWidth;
  const y = (-v.y * 0.5 + 0.5) * innerHeight;
  const el = document.createElement('div');
  el.className = 'popup' + (cls ? ' ' + cls : '');
  el.textContent = text;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}
export function banner(title, sub, ms) {
  bannerEl.querySelector('.bTitle').textContent = title;
  bannerEl.querySelector('.bSub').textContent = sub || '';
  bannerEl.classList.add('on');
  state.bannerTimer = ms || 2200;
  clearTimeout(banner._t);
  banner._t = setTimeout(() => bannerEl.classList.remove('on'), state.bannerTimer);
}

const shardGeo = new THREE.TetrahedronGeometry(0.55);
export function explodeAt(posV, color, big) {
  const n = big ? 46 : 18;
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  const vel = [];
  for (let i = 0; i < n; i++) {
    p[i*3] = posV.x; p[i*3+1] = posV.y; p[i*3+2] = posV.z;
    const s = big ? 90 : 46;
    vel.push(new THREE.Vector3((Math.random()-0.5) * s, (Math.random()-0.5) * s, (Math.random()-0.5) * s));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: big ? 3.4 : 2.1, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  bloomify(pts);
  scene.add(pts);
  state.explosions.push({ object: pts, vel, life: 1, big: !!big });
  if (big) {
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebulaTexture('#ffffff', '#' + color.toString(16).padStart(6, '0')), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    flash.position.copy(posV); flash.scale.set(30, 30, 1);
    bloomify(flash); scene.add(flash);
    state.explosions.push({ object: flash, vel: [], life: 1.4, fadeOnly: true });
  }
}
export function spawnSparks(posV, color, n) {
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  const vel = [];
  for (let i = 0; i < n; i++) {
    p[i*3] = posV.x; p[i*3+1] = posV.y; p[i*3+2] = posV.z;
    vel.push(new THREE.Vector3((Math.random()-0.5) * 30, (Math.random()-0.5) * 30, (Math.random()-0.5) * 30));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 1.3, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  bloomify(pts);
  scene.add(pts);
  state.explosions.push({ object: pts, vel, life: 0.5 });
}
export function spawnDebris(posV, color, n) {
  for (let i = 0; i < n; i++) {
    if (state.debris.length > 90) { const old = state.debris.shift(); scene.remove(old.mesh); old.mesh.material.dispose(); }
    const mesh = new THREE.Mesh(shardGeo, new THREE.MeshStandardMaterial({ color: 0x1a2030, emissive: color, emissiveIntensity: 0.9, transparent: true, roughness: 0.5, metalness: 0.6, fog: false }));
    mesh.position.copy(posV);
    mesh.scale.setScalar(0.6 + Math.random() * 1.1);
    scene.add(mesh);
    state.debris.push({
      mesh, life: 2600 + Math.random() * 1600, maxLife: 4200,
      vel: new THREE.Vector3((Math.random()-0.5) * 40, (Math.random()-0.5) * 40, (Math.random()-0.5) * 40 + 8),
      spin: new THREE.Vector3(Math.random() * 4, Math.random() * 4, Math.random() * 4),
    });
  }
}

function flashDamage() {
  damageFlash.classList.add('on');
  setTimeout(() => damageFlash.classList.remove('on'), 220);
}

export const ROLE = {
  popcorn:  { hp: 1,   radius: 2.2, score: 40,   color: 0xff7adc, css: '#ff7adc', label: 'POPCORN — swarm, rams you' },
  pressure: { hp: 3,   radius: 3.0, score: 90,   color: 0xff6a4d, css: '#ff6a4d', label: 'PRESSURE — aimed fire, strafes' },
  denier:   { hp: 7,   radius: 3.6, score: 150,  color: 0x9a6bff, css: '#9a6bff', label: 'DENIER — static walls, blocks lanes' },
  elite:    { hp: 12,  radius: 3.8, score: 300,  color: 0xffc44d, css: '#ffc44d', label: 'ELITE — dense patterns, high HP' },
  boss:     { hp: 130, radius: 9.0, score: 2600, color: 0xff3d7a, css: '#ff3d7a', label: 'WARDEN' },
};
const G = {
  popcornCore: new THREE.TetrahedronGeometry(1.5),
  pressureBody: new THREE.ConeGeometry(1.7, 4.6, 6),
  pressureWing: new THREE.BoxGeometry(2.8, 0.12, 1.1),
  denierPlate: new THREE.CylinderGeometry(2.9, 2.9, 1.4, 6),
  denierCore: new THREE.SphereGeometry(1.15, 12, 12),
  eliteCore: new THREE.IcosahedronGeometry(2.3, 0),
  eliteRing: new THREE.TorusGeometry(3.2, 0.3, 8, 24),
  eliteSpike: new THREE.ConeGeometry(0.5, 1.9, 6),
  bossCore: new THREE.IcosahedronGeometry(6.5, 1),
  bossRing: new THREE.TorusGeometry(9.2, 0.7, 10, 44),
  bossWing: new THREE.ConeGeometry(2.2, 7.5, 5),
  bossEye: new THREE.SphereGeometry(1.9, 14, 14),
};
const MAT = {
  popcorn: () => new THREE.MeshStandardMaterial({ color: 0xff7adc, emissive: 0x8f2a6a, emissiveIntensity: 1.5, roughness: 0.35, metalness: 0.5, fog: false }),
  pressure: () => new THREE.MeshStandardMaterial({ color: 0xff6a4d, emissive: 0x7a2510, emissiveIntensity: 1.25, roughness: 0.4, metalness: 0.55, fog: false }),
  pressureWing: () => new THREE.MeshStandardMaterial({ color: 0x33110a, emissive: 0x57180c, emissiveIntensity: 0.8, roughness: 0.5, metalness: 0.6, fog: false }),
  denier: () => new THREE.MeshStandardMaterial({ color: 0x9a6bff, emissive: 0x3a1f7a, emissiveIntensity: 1.2, roughness: 0.4, metalness: 0.6, fog: false }),
  denierCore: () => new THREE.MeshStandardMaterial({ color: 0xe8dcff, emissive: 0x6a3aff, emissiveIntensity: 2.0, roughness: 0.2, metalness: 0.4, fog: false }),
  elite: () => new THREE.MeshStandardMaterial({ color: 0xffc44d, emissive: 0x7a5a10, emissiveIntensity: 1.35, roughness: 0.3, metalness: 0.7, fog: false }),
  eliteRing: () => new THREE.MeshStandardMaterial({ color: 0x3a2a08, emissive: 0xffc44d, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.7, fog: false }),
  boss: () => new THREE.MeshStandardMaterial({ color: 0x2a0f35, emissive: 0xb03aff, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.75, fog: false }),
  bossRing: () => new THREE.MeshStandardMaterial({ color: 0x1a0822, emissive: 0xff3d7a, emissiveIntensity: 1.1, roughness: 0.4, metalness: 0.7, fog: false }),
  bossEye: () => new THREE.MeshBasicMaterial({ color: 0xffd0f2, fog: false }),
};
const glowTexByRole = {};
function roleGlowTex(role) {
  if (!glowTexByRole[role]) glowTexByRole[role] = nebulaTexture(ROLE[role].css, shadeHex(ROLE[role].css));
  return glowTexByRole[role];
}
function shadeHex(hex) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(0.35);
  return '#' + c.getHexString();
}

function buildEnemyMesh(role) {
  const g = new THREE.Group();
  const mats = [];
  let eye = null;
  if (role === 'popcorn') {
    const m = MAT.popcorn(); mats.push(m);
    g.add(new THREE.Mesh(G.popcornCore, m));
  } else if (role === 'pressure') {
    const m = MAT.pressure(); mats.push(m);
    const body = new THREE.Mesh(G.pressureBody, m);
    body.rotation.x = Math.PI / 2; // apex toward player (+z)
    g.add(body);
    const wm = MAT.pressureWing(); mats.push(wm);
    const w1 = new THREE.Mesh(G.pressureWing, wm); w1.position.set(-2.1, 0, 0.6); w1.rotation.y = 0.4;
    const w2 = new THREE.Mesh(G.pressureWing, wm); w2.position.set(2.1, 0, 0.6); w2.rotation.y = -0.4;
    g.add(w1, w2);
  } else if (role === 'denier') {
    const m = MAT.denier(); mats.push(m);
    const plate = new THREE.Mesh(G.denierPlate, m);
    plate.rotation.x = Math.PI / 2; // flat face toward player
    g.add(plate);
    const cm = MAT.denierCore(); mats.push(cm);
    g.add(new THREE.Mesh(G.denierCore, cm));
  } else if (role === 'elite') {
    const m = MAT.elite(); mats.push(m);
    g.add(new THREE.Mesh(G.eliteCore, m));
    const rm = MAT.eliteRing(); mats.push(rm);
    const ring = new THREE.Mesh(G.eliteRing, rm);
    ring.rotation.x = Math.PI / 2.4;
    g.add(ring);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(G.eliteSpike, m);
      const a = k / 4 * Math.PI * 2 + Math.PI / 4;
      sp.position.set(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0);
      sp.rotation.z = -a - Math.PI / 2;
      g.add(sp);
    }
  } else if (role === 'boss') {
    const m = MAT.boss(); mats.push(m);
    g.add(new THREE.Mesh(G.bossCore, m));
    const rm = MAT.bossRing(); mats.push(rm);
    const r1 = new THREE.Mesh(G.bossRing, rm); r1.rotation.x = Math.PI / 2.6; g.add(r1);
    const r2 = new THREE.Mesh(G.bossRing, rm); r2.rotation.x = Math.PI / 1.7; r2.rotation.y = 0.6; r2.scale.setScalar(0.8); g.add(r2);
    for (let k = 0; k < 4; k++) {
      const w = new THREE.Mesh(G.bossWing, m);
      const a = k / 4 * Math.PI * 2;
      w.position.set(Math.cos(a) * 8, Math.sin(a) * 8, -1);
      w.rotation.z = -a + Math.PI / 2;
      w.rotation.x = 0.4;
      g.add(w);
    }
    const em = MAT.bossEye(); mats.push(em);
    eye = new THREE.Mesh(G.bossEye, em);
    eye.position.set(0, 0, 5.6);
    g.add(eye);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: roleGlowTex(role), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    opacity: role === 'boss' ? 0.5 : 0.32, fog: false,
  }));
  glow.scale.setScalar(role === 'boss' ? 34 : role === 'elite' ? 13 : 9);
  g.add(glow);
  bloomify(g);
  return { group: g, mats, glow, eye };
}

function spawnEnemy(role, side, idx, total) {
  const built = buildEnemyMesh(role);
  const x = side ? side * CORR_X * 0.55 + (Math.random() - 0.5) * 34 : (Math.random() - 0.5) * CORR_X * 1.5;
  const y = (Math.random() - 0.5) * CORR_Y * 1.25;
  const z = role === 'boss' ? -430 : -380 - Math.random() * 140 - idx * 16;
  built.group.position.set(THREE.MathUtils.clamp(x, -CORR_X, CORR_X), THREE.MathUtils.clamp(y, -CORR_Y, CORR_Y), z);
  scene.add(built.group);
  const base = ROLE[role];
  const e = {
    group: built.group, mats: built.mats, glow: built.glow, eye: built.eye,
    role, hp: base.hp, maxHp: base.hp, radius: base.radius,
    flashT: 0, dead: false, phase: Math.random() * Math.PI * 2, life: 0,
    fireTimer: 1400 + Math.random() * 1800, telegraph: 0, emit: null, grazeCd: 0,
    knock: new THREE.Vector3(), baseSpeed: 0, hoverZ: 0,
    aimLock: new THREE.Vector3(), patternIdx: 0, attackTimer: 0, attackIdx: -1,
    baseGlowScale: built.glow.scale.x, baseEmissives: built.mats.map(m => ({ m, e: m.emissive ? m.emissive.getHex() : 0, i: m.emissiveIntensity || 0 })),
  };
  if (role === 'popcorn') {
    e.baseSpeed = 52 + state.wave * 2.5 + Math.random() * 14;
    const target = new THREE.Vector3(ship.x * 0.6 + (Math.random() - 0.5) * 20, ship.y * 0.6 + (Math.random() - 0.5) * 14, 0);
    e.vel = target.sub(built.group.position).normalize().multiplyScalar(e.baseSpeed);
  } else if (role === 'pressure') {
    e.baseSpeed = 60 + state.wave * 2; e.hoverZ = -150 - Math.random() * 60;
    e.strafeAmp = 26 + Math.random() * 22; e.strafeSpd = 0.8 + Math.random() * 0.8;
    e.baseX = built.group.position.x;
  } else if (role === 'denier') {
    e.baseSpeed = 34 + state.wave * 1.2; e.hoverZ = -120 - Math.random() * 40;
  } else if (role === 'elite') {
    e.baseSpeed = 55 + state.wave * 1.5; e.hoverZ = -190 - Math.random() * 50;
    e.lissA = 0.5 + Math.random() * 0.4; e.lissB = 0.7 + Math.random() * 0.5;
  } else if (role === 'boss') {
    e.baseSpeed = 46; e.hoverZ = -200;
    e.maxHp = e.hp = base.hp + 45 * state.bossIndex;
    e.attackTimer = 3.2;
    state.bossRef = e;
    bossNameEl.textContent = 'WARDEN ' + ['I', 'II', 'III', 'IV', 'V'][Math.min(state.bossIndex - 1, 4)];
    bossBarEl.classList.remove('hidden');
  }
  state.enemies.push(e);
  if (!introduced.has(role) && role !== 'boss') {
    introduced.add(role);
    banner('NEW THREAT', base.label, 2400);
  }
  if (role === 'boss' && !introduced.has('boss')) { introduced.add('boss'); }
  return e;
}

function removeEnemy(e) {
  e.dead = true;
  scene.remove(e.group);
  for (const m of e.mats) m.dispose();
  e.glow.material.dispose();
  const i = state.enemies.indexOf(e);
  if (i >= 0) state.enemies.splice(i, 1);
}
export function clearEnemies() {
  for (const e of state.enemies.slice()) removeEnemy(e);
  state.bossRef = null;
  bossBarEl.classList.add('hidden');
}

function hitEnemy(e, dirV, dmg) {
  e.hp -= dmg;
  e.flashT = 70;
  for (const fm of e.mats) if (fm.emissive) { fm.emissive.setHex(0xffffff); fm.emissiveIntensity = 3.2; }
  e.knock.addScaledVector(dirV, e.role === 'boss' ? 1.2 : 5.5);
  sfx.hit();
  spawnSparks(e.group.position, 0xffe9a8, 3);
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  const base = ROLE[e.role];
  explodeAt(e.group.position, base.color, e.role === 'elite' || e.role === 'boss');
  spawnDebris(e.group.position, base.color, e.role === 'boss' ? 14 : e.role === 'elite' ? 8 : 4);
  // combo + score
  state.chain++;
  state.chainTimer = chainWindow();
  if (state.chain > state.bestChain) state.bestChain = state.chain;
  const m = multOf(state.chain);
  const pts = addScore(base.score, e.group.position, { cls: m > 1 ? 'combo' : '' });
  stats.kills++;
  if (m > state.lastMult) {
    state.lastMult = m;
    sfx.combo(m);
    spawnPopup(e.group.position.clone().add(new THREE.Vector3(0, 4, 0)), '×' + m + ' CHAIN', 'combo');
  }
  if (e.role === 'boss') {
    sfx.kill(true);
    hitStop(140); slowMo(0.35, 700); addShake(1.2, e.group.position);
    bossBarEl.classList.add('hidden');
    state.bossRef = null;
    banner('WARDEN DESTROYED', '+' + pts.toLocaleString(), 2400);
  } else {
    sfx.kill(false);
    hitStop(e.role === 'elite' ? 70 : 40);
    addShake(e.role === 'elite' ? 0.55 : 0.3, e.group.position);
  }
  removeEnemy(e);
}

// ---------- enemy fire ----------
const EB_STYLE = {
  aimed:  { color: '#ff5a5a', rim: '#3d0a0a', speed: 105, size: 2.6, order: 20 },
  static: { color: '#b06bff', rim: '#22093d', speed: 78,  size: 3.4, order: 16 },
  spray:  { color: '#ff9a3d', rim: '#3d1c05', speed: 135, size: 2.2, order: 22 },
  boss:   { color: '#ff3d7a', rim: '#3d0518', speed: 95,  size: 3.0, order: 18 },
};
const ebTex = {}, ebMat = {};
for (const k in EB_STYLE) {
  const s = EB_STYLE[k];
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g2 = cv.getContext('2d');
  const grad = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.2, '#ffffff');
  grad.addColorStop(0.33, s.color);
  grad.addColorStop(0.5, s.color);
  grad.addColorStop(0.62, s.rim);
  grad.addColorStop(0.74, 'rgba(8,4,10,0.4)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g2.fillStyle = grad; g2.fillRect(0, 0, 64, 64);
  ebTex[k] = new THREE.CanvasTexture(cv);
  ebMat[k] = new THREE.SpriteMaterial({ map: ebTex[k], transparent: true, depthTest: false, depthWrite: false, fog: false });
}
bloomify(new THREE.Group()); // noop keep linter quiet

function spawnEBullet(posV, dir, styleName, speedMul) {
  if (state.eBullets.length > 420) removeEBullet(0);
  const s = EB_STYLE[styleName];
  const sprite = new THREE.Sprite(ebMat[styleName]);
  sprite.position.copy(posV);
  sprite.scale.setScalar(s.size * (0.9 + Math.random() * 0.2));
  sprite.renderOrder = s.order; // distinct per style: small/fast bullets draw over big/slow
  sprite.layers.enable(BLOOM_LAYER);
  scene.add(sprite);
  state.eBullets.push({
    sprite, vel: dir.clone().normalize().multiplyScalar(s.speed * (speedMul || 1)),
    r: 1.0, grazed: false, life: 8000, style: styleName,
  });
}
function removeEBullet(i) {
  scene.remove(state.eBullets[i].sprite);
  state.eBullets.splice(i, 1);
}
const _fireDir = new THREE.Vector3();
function fireAimedVolley(e, count, spreadRad, styleName, speedMul) {
  const origin = e.group.position;
  for (let i = 0; i < count; i++) {
    _fireDir.copy(shipGroup.position).sub(origin);
    if (spreadRad > 0 && count > 1) {
      const off = (i / (count - 1) - 0.5) * spreadRad;
      const c = Math.cos(off), s2 = Math.sin(off);
      _fireDir.set(_fireDir.x * c + _fireDir.z * s2, _fireDir.y, -_fireDir.x * s2 + _fireDir.z * c);
    } else if (spreadRad > 0) {
      _fireDir.x += (Math.random() - 0.5) * spreadRad * 20;
      _fireDir.y += (Math.random() - 0.5) * spreadRad * 20;
    }
    spawnEBullet(origin, _fireDir, styleName, speedMul);
  }
}
function fireRadial(e, n, gapCount, baseAngle, styleName, speedMul, gapWidth) {
  const origin = e.group.position;
  const gaps = [];
  for (let gI = 0; gI < gapCount; gI++) gaps.push(baseAngle + (gI / gapCount) * Math.PI * 2 + Math.random() * 0.8);
  for (let i = 0; i < n; i++) {
    const a = baseAngle + (i / n) * Math.PI * 2;
    let blocked = false;
    for (const gp of gaps) {
      let d = Math.abs(((a - gp) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if (d < (gapWidth || 0.42)) { blocked = true; break; }
    }
    if (blocked) continue;
    _fireDir.set(Math.cos(a), Math.sin(a), 0.12);
    spawnEBullet(origin, _fireDir, styleName, speedMul);
  }
}
function startEmit(e, count, interval, fn) { e.emit = { left: count, next: 0, interval, fn }; }
function updateEmit(e, dt) {
  if (!e.emit) return;
  e.emit.next -= dt;
  while (e.emit.next <= 0 && e.emit.left > 0) {
    e.emit.fn(e);
    e.emit.left--;
    e.emit.next += e.emit.interval;
  }
  if (e.emit.left <= 0) e.emit = null;
}
function setTelegraph(e, ms) {
  e.telegraph = ms;
  // lock aim at telegraph start — committed, readable, fake-out-able
  e.aimLock.copy(shipGroup.position);
  sfx.charge();
}

function enemyFire(e, dt) {
  updateEmit(e, dt);
  if (e.role === 'boss') { updateBossFire(e, dt); return; }
  if (e.role === 'popcorn') return; // ram-only threat — no telegraph without payoff
  if (e.telegraph > 0) {
    e.telegraph -= dt;
    const k = 1 - Math.max(0, e.telegraph) / 700;
    e.glow.scale.setScalar(e.baseGlowScale * (1 + k * 0.9));
    e.glow.material.opacity = 0.32 + k * 0.5;
    if (e.telegraph <= 0) {
      e.glow.scale.setScalar(e.baseGlowScale);
      e.glow.material.opacity = 0.32;
      executePattern(e);
    }
    return;
  }
  e.fireTimer -= dt * state.waveRampFire;
  if (e.fireTimer <= 0 && e.group.position.z < -50 && state.mode === 'playing') {
    setTelegraph(e, e.role === 'denier' ? 700 : 600);
    e.fireTimer = (e.role === 'pressure' ? 2300 + Math.random() * 1300 : e.role === 'denier' ? 3400 + Math.random() * 1400 : 3000 + Math.random() * 1600);
  }
}
function executePattern(e) {
  if (e.role === 'pressure') {
    // aimed volley at the locked position (fake-out window during telegraph)
    const n = 1 + (Math.random() < 0.45 ? 1 : 0) + (state.wave >= 7 && Math.random() < 0.4 ? 1 : 0);
    const saved = shipGroup.position.clone();
    shipGroup.position.copy(e.aimLock);
    fireAimedVolley(e, n, 0.16, 'aimed', 1 + (state.waveRampSpeed - 1) * 0.6);
    shipGroup.position.copy(saved);
  } else if (e.role === 'denier') {
    e.patternIdx++;
    if (e.patternIdx % 2 === 1) {
      fireRadial(e, 20, 2, Math.random() * Math.PI, 'static', 1, 0.4);
    } else {
      // wall fan aimed across the corridor with a moving gap
      const dirBase = new THREE.Vector3().subVectors(e.aimLock, e.group.position).normalize();
      for (let i = -5; i <= 5; i++) {
        if (i === 0 || i === ((e.patternIdx >> 1) % 2 === 0 ? -3 : 3)) continue; // gap
        _fireDir.copy(dirBase);
        const c = Math.cos(i * 0.14), s2 = Math.sin(i * 0.14);
        _fireDir.set(dirBase.x * c + dirBase.z * s2, dirBase.y, -dirBase.x * s2 + dirBase.z * c);
        spawnEBullet(e.group.position, _fireDir, 'static', 1);
      }
    }
  } else if (e.role === 'elite') {
    e.patternIdx++;
    if (e.patternIdx % 2 === 1) {
      // spiral burst
      let ang = Math.random() * Math.PI * 2;
      startEmit(e, 14, 85, en => {
        ang += 0.55;
        _fireDir.set(Math.cos(ang), Math.sin(ang), 0.25);
        spawnEBullet(en.group.position, _fireDir, 'boss', 0.95);
      });
    } else {
      const saved = shipGroup.position.clone();
      shipGroup.position.copy(e.aimLock);
      fireAimedVolley(e, 3, 0.1, 'aimed', 1.05);
      shipGroup.position.copy(saved);
      fireRadial(e, 12, 0, Math.random() * Math.PI, 'static', 0.85, 0);
    }
  }
}

// ---------- boss ----------
const BOSS_ATTACKS = ['fan', 'ring', 'spiral', 'spray'];
function updateBossFire(e, dt) {
  if (e.telegraph > 0) {
    e.telegraph -= dt;
    const k = 1 - Math.max(0, e.telegraph) / 700;
    if (e.eye) { e.eye.material.color.setHex(0xffffff); e.eye.scale.setScalar(1 + k * 0.7); }
    e.glow.material.opacity = 0.5 + k * 0.45;
    if (e.telegraph <= 0) {
      if (e.eye) { e.eye.material.color.setHex(0xffd0f2); e.eye.scale.setScalar(1); }
      e.glow.material.opacity = 0.5;
      runBossAttack(e);
    }
    return;
  }
  updateEmit(e, dt);
  const hpFrac = e.hp / e.maxHp;
  e.attackTimer -= dt * (1 + (1 - hpFrac) * 0.6); // more aggressive as it dies
  if (e.attackTimer <= 0 && state.mode === 'playing') {
    let next;
    do { next = (Math.random() * BOSS_ATTACKS.length) | 0; } while (next === e.attackIdx);
    e.attackIdx = next;
    e.attackTimer = THREE.MathUtils.lerp(6.5, 3.6, 1 - hpFrac) * 1000;
    setTelegraph(e, 700);
  }
}
function runBossAttack(e) {
  const kind = BOSS_ATTACKS[e.attackIdx];
  const spdMul = 1 + (1 - e.hp / e.maxHp) * 0.45;
  if (kind === 'fan') {
    startEmit(e, 3, 260, en => {
      const saved = shipGroup.position.clone();
      shipGroup.position.copy(en.aimLock);
      fireAimedVolley(en, 7, 1.25, 'boss', spdMul);
      shipGroup.position.copy(saved);
    });
  } else if (kind === 'ring') {
    startEmit(e, 2, 520, en => {
      fireRadial(en, 30, 2, Math.random() * Math.PI, 'boss', 0.76 * spdMul, 0.36);
    });
  } else if (kind === 'spiral') {
    let ang = Math.random() * Math.PI * 2;
    startEmit(e, 26, 100, en => {
      ang += 0.42;
      for (const arm of [0, Math.PI]) {
        _fireDir.set(Math.cos(ang + arm), Math.sin(ang + arm), 0.2);
        spawnEBullet(en.group.position, _fireDir, 'boss', 0.92 * spdMul);
      }
    });
  } else if (kind === 'spray') {
    startEmit(e, 16, 75, en => {
      _fireDir.set((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.0, 1);
      spawnEBullet(en.group.position, _fireDir, 'spray', spdMul);
    });
  }
}

// ---------- enemy movement ----------
const _velS = new THREE.Vector3();
export function updateEnemy(e, dt, t) {
  e.life += dt / 1000;
  if (e.grazeCd > 0) e.grazeCd -= dt;
  const p = e.group.position;
  // smoothed velocity estimate (u/s) from last frame's displacement — feeds the
  // intercept lead in fireBullet's aim assist
  if (!e.velEst) e.velEst = new THREE.Vector3();
  if (!e._lastP) e._lastP = new THREE.Vector3();
  else {
    _velS.copy(p).sub(e._lastP).multiplyScalar(1000 / Math.max(dt, 1));
    e.velEst.lerp(_velS, 0.4);
  }
  e._lastP.copy(p);
  // white flash decay
  if (e.flashT > 0) {
    e.flashT -= dt;
    if (e.flashT <= 0) {
      for (const be of e.baseEmissives) { if (be.m.emissive) { be.m.emissive.setHex(be.e); be.m.emissiveIntensity = be.i; } }
    }
  }
  const spd = e.baseSpeed * state.waveRampSpeed;
  if (e.role === 'popcorn') {
    p.addScaledVector(e.vel, dt / 1000 * state.waveRampSpeed);
    p.x += Math.sin(e.life * 3.4 + e.phase) * 16 * dt / 1000;
    p.y += Math.cos(e.life * 2.7 + e.phase) * 12 * dt / 1000;
    e.group.rotation.x += dt * 0.004;
    e.group.rotation.y += dt * 0.005;
    if (p.z > 34) { removeEnemy(e); return; } // escaped — lost score, no damage
  } else if (e.role === 'pressure') {
    if (p.z < e.hoverZ) p.z += spd * 1.3 * dt / 1000;
    else {
      // committed strafe: pick a side target, move there, fire — baitable
      if (Math.random() < dt / 2600) e.baseX = THREE.MathUtils.clamp(ship.x + (Math.random() - 0.5) * 90, -CORR_X + 8, CORR_X - 8);
      p.x += (e.baseX - p.x) * Math.min(1, dt * 0.0022) + Math.sin(e.life * e.strafeSpd + e.phase) * e.strafeAmp * dt / 1000 * 0.6;
      p.y += (ship.y * 0.4 - p.y) * Math.min(1, dt * 0.0012);
      if (p.z > -70) p.z -= 60 * dt / 1000; // respect space
    }
    e.group.rotation.y = Math.sin(e.life * 0.8 + e.phase) * 0.2;
  } else if (e.role === 'denier') {
    if (p.z < e.hoverZ) p.z += spd * dt / 1000;
    p.x += Math.sin(e.life * 0.4 + e.phase) * 8 * dt / 1000;
    e.group.rotation.z += dt * 0.0012;
  } else if (e.role === 'elite') {
    if (p.z < e.hoverZ) p.z += spd * dt / 1000;
    p.x = Math.sin(e.life * e.lissA + e.phase) * 46;
    p.y = Math.cos(e.life * e.lissB + e.phase * 1.7) * 26;
    e.group.rotation.y += dt * 0.002;
    e.group.rotation.x += dt * 0.0014;
  } else if (e.role === 'boss') {
    if (p.z < e.hoverZ) p.z += spd * dt / 1000;
    p.x = Math.sin(e.life * 0.32 + e.phase) * 48;
    p.y = Math.cos(e.life * 0.21) * 16;
    e.group.rotation.z += dt * 0.0006;
    e.group.children.forEach((c, i) => { if (c.geometry === G.bossRing) c.rotation.z += dt * 0.0018 * (i % 2 ? -1 : 1); });
  }
  // knockback decay
  if (e.knock.lengthSq() > 0.001) {
    p.addScaledVector(e.knock, dt / 1000);
    e.knock.multiplyScalar(Math.pow(0.86, dt / 16));
  }
  p.x = THREE.MathUtils.clamp(p.x, -CORR_X - 10, CORR_X + 10);
  p.y = THREE.MathUtils.clamp(p.y, -CORR_Y - 8, CORR_Y + 8);
  enemyFire(e, dt);
}

function buildWave(w) {
  const q = [];
  if (w % 5 === 0) {
    q.push({ t: 1.6, role: 'boss', count: 1, side: 0 });
    q.push({ t: 8, role: 'popcorn', count: 4, side: -1 });
    q.push({ t: 22, role: 'popcorn', count: 4, side: 1 });
    return q;
  }
  let budget = Math.min(5 + Math.round(w * 1.7), 20);
  let t = 1.2;
  const roles = ['popcorn'];
  if (w >= 2) roles.push('pressure');
  if (w >= 3) roles.push('denier');
  let eliteLeft = w >= 4 ? Math.min(1 + Math.floor((w - 4) / 3), 3) : 0;
  const stream = w >= 6; // Toaplan alternating left/right spawns force movement
  let n = 0;
  while (budget > 0 && t < 42) {
    let role;
    if (eliteLeft > 0 && (budget <= 3 || Math.random() < 0.16)) { role = 'elite'; eliteLeft--; }
    else role = roles[(Math.random() * roles.length) | 0];
    let count = role === 'popcorn' ? 3 + ((Math.random() * 3) | 0) : role === 'pressure' ? 1 + ((Math.random() * 2) | 0) : 1;
    count = Math.min(count, budget);
    const side = stream ? (n++ % 2 === 0 ? -1 : 1) : 0;
    q.push({ t, role, count, side });
    if (role === 'elite' && w >= 11 && eliteLeft > 0) { eliteLeft--; q.push({ t: t + 3, role: 'elite', count: 1, side: 0 }); } // twin elites keep the curiosity engine moving
    budget -= count;
    t += role === 'denier' ? 5 + Math.random() * 3 : 2.4 + Math.random() * 2.4;
  }
  if (w >= 8) { // denier crossfire — two lanes close in at once from wave 8
    const ct = 5 + Math.random() * 4;
    q.push({ t: ct, role: 'denier', count: 1, side: -1 });
    q.push({ t: ct, role: 'denier', count: 1, side: 1 });
  }
  q.sort((a, b) => a.t - b.t);
  return q;
}
export function startWave(w) {
  state.wave = w;
  state.waveElapsed = 0; state.waveScore = 0; state.waveState = 'spawning'; state.waveTimer = 0;
  state.waveRampFire = 1; state.waveRampSpeed = 1;
  state.waveQueue = buildWave(w);
  hudWave.textContent = 'WAVE ' + w;
  if (w % 5 === 0) {
    state.bossIndex++;
    banner('WARNING', 'WARDEN SIGNATURE DETECTED', 2600);
    sfx.boss();
  } else {
    sfx.wave();
  }
}
export function updateWave(dt) {
  if (state.mode === 'dying') return; // freeze wave flow during the death animation (no upgrade/next-wave mid-death)
  if (state.waveState === 'spawning') {
    state.waveTimer += dt / 1000;
    state.waveElapsed += dt / 1000;
    while (state.waveQueue.length && state.waveQueue[0].t <= state.waveTimer) {
      const ev = state.waveQueue.shift();
      for (let i = 0; i < ev.count; i++) spawnEnemy(ev.role, ev.side, i, ev.count);
    }
    const prog = THREE.MathUtils.clamp(state.waveElapsed / state.waveDuration, 0, 1);
    state.waveRampFire = 1 + prog * 0.5;   // pressure ramps within the wave...
    state.waveRampSpeed = 1 + prog * 0.35; // ...then releases on clear
    if (!state.waveQueue.length && state.enemies.length === 0) {
      state.waveState = 'clear'; state.waveTimer = 0;
      stats.wavesCleared++;
      banner('WAVE ' + state.wave + ' CLEAR', '+' + state.waveScore.toLocaleString() + ' THIS WAVE', 2200);
      sfx.wave();
      if (state.wave % 2 === 0 && state.shieldCharges < state.shieldMax) {
        state.shieldCharges++;
        spawnPopup(shipGroup.position.clone().add(new THREE.Vector3(0, 6, 0)), '+SHIELD', 'graze');
        sfx.pickup();
        addShake(0.12);
      }
    }
  } else if (state.waveState === 'clear') {
    state.waveTimer += dt / 1000;
    if (state.waveTimer > 2.2) {
      if (state.wave % 3 === 0 || state.wave % 5 === 0) openUpgrade();
      else startWave(state.wave + 1);
    }
  }
}

// ---------- upgrades (D2: pick 1 of 3 at milestones) ----------
const UPGRADES = [
  { id: 'twin', name: 'Twin Bolt', desc: '+1 cannon stream. Every bolt still hits for full damage.', max: 2, w: 3, apply() { up.streams++; up.streamSpread = 0.05 * up.streams; } },
  { id: 'rapid', name: 'Overclock', desc: 'Fire rate +20%.', max: 2, w: 3, apply() { up.fireInterval *= 0.8; } },
  { id: 'coolant', name: 'Coolant Cells', desc: 'Heat buildup −25% per shot.', max: 2, w: 3, apply() { up.heatPerShot *= 0.75; } },
  { id: 'vent', name: 'Emergency Vent', desc: 'Overheat unlocks earlier. Cooling +30%.', max: 1, w: 2, apply() { up.overheatResume = 20; up.coolMul *= 1.3; } },
  { id: 'heavy', name: 'Heavy Rounds', desc: '+1 damage per bolt, −8% bolt speed.', max: 2, w: 2, apply() { up.bulletDmg++; up.bulletSpeed *= 0.92; } },
  { id: 'focus', name: 'Focus Lens', desc: 'Bolt hit radius +50%.', max: 1, w: 2, apply() { up.bulletRadius *= 1.5; } },
  { id: 'chain', name: 'Chain Amplifier', desc: 'Combo window +35%.', max: 2, w: 2, apply() { state.chainWindowMul *= 1.35; } },
  { id: 'graze', name: 'Graze Matrix', desc: 'Graze radius +50%, graze score ×2.', max: 1, w: 2, apply() { up.grazeRadius *= 1.5; up.grazeScore *= 2; } },
  { id: 'dashcore', name: 'Dash Core', desc: '+1 dash charge.', max: 2, w: 2, apply() { state.dashMax++; state.dashCharges++; } },
  { id: 'shieldcell', name: 'Shield Cell', desc: '+1 shield charge now, +1 max.', max: 2, w: 2, apply() { state.shieldMax++; state.shieldCharges = Math.min(state.shieldMax, state.shieldCharges + 1); } },
  { id: 'spare', name: 'Spare Hull', desc: '+1 life.', max: 2, w: 1, apply() { state.lives++; } },
];
export function openUpgrade() {
  const bag = UPGRADES.filter(u => (taken[u.id] || 0) < u.max);
  state.currentOffers = [];
  while (state.currentOffers.length < 3 && bag.length) {
    const total = bag.reduce((s, u) => s + u.w, 0);
    let r = Math.random() * total, pick = bag[0];
    for (const u of bag) { r -= u.w; if (r <= 0) { pick = u; break; } }
    state.currentOffers.push(pick);
    bag.splice(bag.indexOf(pick), 1);
  }
  if (!state.currentOffers.length) { startWave(state.wave + 1); return; } // all mods maxed — skip the milestone, never show an empty overlay
  state.mode = 'upgrade';
  uCardsEl.innerHTML = '';
  state.currentOffers.forEach((u, i) => {
    const card = document.createElement('div');
    card.className = 'uCard';
    card.innerHTML = '<div class="uKey">' + (i + 1) + '</div><div class="uName">' + u.name + '</div><div class="uDesc">' + u.desc + '</div>';
    card.addEventListener('click', () => pickUpgrade(i));
    uCardsEl.appendChild(card);
  });
  upgradeOverlay.classList.remove('hidden');
  reticle.classList.remove('on');
  sfx.ui();
}
export function pickUpgrade(i) {
  if (state.mode !== 'upgrade' || !state.currentOffers[i]) return;
  const u = state.currentOffers[i];
  taken[u.id] = (taken[u.id] || 0) + 1;
  u.apply();
  upgradeOverlay.classList.add('hidden');
  state.mode = 'playing';
  reticle.classList.add('on');
  state.invuln = Math.max(state.invuln, 1200);
  sfx.pickup();
  addShake(0.12);
  banner(u.name.toUpperCase(), 'MOD INSTALLED', 1600);
  startWave(state.wave + 1);
}

const UPV = new THREE.Vector3(0, 1, 0);
const pBulletMat = new THREE.SpriteMaterial({ map: glowTexCyan, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, fog: false });

export function tryFire(dt) {
  const wantFire = pointer.down && !state.overheated && (state.mode === 'playing');
  // heat economy
  if (state.overheated) {
    state.heat -= 34 * up.coolMul * dt / 1000;
    if (state.heat <= up.overheatResume) { state.heat = 0; state.overheated = false; sfx.cooled(); }
    state.heat = Math.max(0, state.heat);
    return;
  }
  state.heat -= (wantFire ? 8 : 30) * up.coolMul * dt / 1000;
  state.heat = Math.max(0, Math.min(100, state.heat));
  state.fireTimer -= dt;
  if (wantFire && state.fireTimer <= 0) {
    fireBullet();
    state.fireTimer = up.fireInterval;
    state.heat += up.heatPerShot;
    if (state.heat >= 100) {
      state.heat = 100; state.overheated = true;
      sfx.overheat(); addShake(0.3);
      spawnSparks(shipGroup.position, 0xff6a4d, 8);
    }
  }
}
const _assistV = new THREE.Vector3(), _assistW = new THREE.Vector3();
// Soft aim (D1 "shots travel to cursor"): when an enemy sits under the cursor ray,
// fire at its lead-intercepted position. The raw ship→plane-point line diverges from
// the cursor ray by parallax (ship and camera are laterally separated), so anything
// not exactly at z=-240 got skipped even with the reticle dead on it.
function aimAssistTarget() {
  let best = null, bestT = Infinity;
  for (const e of state.enemies) {
    if (e.dead) continue;
    _assistV.copy(e.group.position).sub(camera.position);
    const t = _assistV.dot(aimRay); // distance along the cursor ray
    if (t <= 0 || t >= bestT) continue;
    _assistW.copy(camera.position).addScaledVector(aimRay, t);
    const rr = e.radius + 4; // world-unit cylinder around the ray
    if (_assistW.distanceToSquared(e.group.position) < rr * rr) { best = e; bestT = t; }
  }
  return best;
}
function fireBullet() {
  stats.shots += up.streams;
  const muzzle = new THREE.Vector3(ship.x, ship.y, shipGroup.position.z - 3.6);
  const target = aimAssistTarget();
  let baseDir;
  if (target) {
    baseDir = target.group.position.clone().sub(muzzle);
    if (target.velEst) { // one-step intercept lead (velEst ≈ u/s, smoothed in updateEnemy)
      const flight = baseDir.length() / up.bulletSpeed;
      baseDir.addScaledVector(target.velEst, flight * 0.85);
    }
    baseDir.normalize();
  } else {
    baseDir = aim.clone().sub(muzzle).normalize();
  }
  for (let s = 0; s < up.streams; s++) {
    const off = up.streams === 1 ? 0 : (s - (up.streams - 1) / 2) * up.streamSpread;
    const c = Math.cos(off), s2 = Math.sin(off);
    const d = new THREE.Vector3(baseDir.x * c + baseDir.z * s2, baseDir.y, -baseDir.x * s2 + baseDir.z * c).normalize();
    const sprite = new THREE.Sprite(pBulletMat);
    sprite.scale.set(2.8, 2.8, 1);
    sprite.renderOrder = 18;
    sprite.layers.enable(BLOOM_LAYER);
    sprite.position.copy(muzzle).add(new THREE.Vector3(off * 8, 0, 0));
    scene.add(sprite);
    state.pBullets.push({ sprite, vel: d.multiplyScalar(up.bulletSpeed), r: up.bulletRadius, life: 2600, dmg: up.bulletDmg });
  }
  state.muzzleT = 45;
  muzzleFlash.visible = true;
  muzzleFlash.scale.setScalar(2.4 + Math.random() * 1.2);
  state.shipKick = 0.55;
  addShake(0.04);
  sfx.shoot();
}
function addScore(base, worldPos, opts) {
  opts = opts || {};
  const d = worldPos ? worldPos.distanceTo(shipGroup.position) : 0;
  const risk = 1 + THREE.MathUtils.clamp((d - 120) / 300, 0, 0.5); // risk-scaled: farther = richer
  const pts = Math.round(base * risk * multOf(state.chain));
  state.score += pts; state.waveScore += pts;
  hudScore.textContent = 'SCORE ' + state.score.toLocaleString();
  if (state.score > state.best) gBestHud.textContent = 'BEST ' + state.score.toLocaleString() + ' ★';
  if (worldPos && opts.popup !== false) spawnPopup(worldPos, '+' + pts.toLocaleString(), opts.cls);
  return pts;
}
let grazePopCount = 0;
function tryGraze(b) {
  if (b.grazed) return;
  b.grazed = true;
  stats.grazes++;
  const pts = Math.round(up.grazeScore * multOf(state.chain));
  state.score += pts; state.waveScore += pts;
  hudScore.textContent = 'SCORE ' + state.score.toLocaleString();
  if (state.score > state.best) gBestHud.textContent = 'BEST ' + state.score.toLocaleString() + ' ★';
  spawnSparks(b.sprite.position, 0x9dffb8, 2);
  const now = performance.now();
  if (now - state.grazeSfxT > 90) { sfx.graze(); state.grazeSfxT = now; }
  if ((grazePopCount++ % 4) === 0) spawnPopup(b.sprite.position, '+' + pts, 'graze');
}
export function playerHit(fromPos) {
  if (state.mode !== 'playing') return; // no damage/re-death outside active play
  if (state.invuln > 0 || state.dashIFrames > 0 || state.shieldTimer > 0) return;
  state.lives--;
  hudLives.textContent = '♥'.repeat(Math.max(0, state.lives)) || '—';
  state.invuln = 2000;
  flashDamage(); sfx.damage();
  addShake(1.5, fromPos);
  hitStop(90);
  if (state.chain > 0) { state.chain = 0; state.lastMult = 1; sfx.chainBreak(); }
  // mercy clear: pop enemy bullets near the ship
  for (let i = state.eBullets.length - 1; i >= 0; i--) {
    if (state.eBullets[i].sprite.position.distanceTo(shipGroup.position) < 34) {
      spawnSparks(state.eBullets[i].sprite.position, 0xffd0f2, 2);
      removeEBullet(i);
    }
  }
  if (state.lives <= 0) startDeath();
}
export function startDeath() {
  state.mode = 'dying';
  state.deathT = 0;
  shipGroup.visible = false;
  explodeAt(shipGroup.position, 0x8ef0ff, true);
  spawnDebris(shipGroup.position, 0x8ef0ff, 12);
  sfx.kill(true);
  hitStop(120); slowMo(0.35, 900); addShake(2.0);
  reticle.classList.remove('on');
}
export function showSummary() {
  state.mode = 'summary';
  const acc = stats.shots > 0 ? Math.round(stats.hits / stats.shots * 100) : 0;
  const secs = Math.round((performance.now() - stats.t0) / 1000);
  const isBest = state.score > state.best;
  if (isBest) {
    state.best = state.score;
    try { localStorage.setItem('astraeb_best', String(state.best)); } catch (e) {}
  }
  sNewBest.classList.toggle('hidden', !isBest);
  sScore.textContent = state.score.toLocaleString();
  sStats.innerHTML =
    '<div class="st">Kills<b>' + stats.kills + '</b></div>' +
    '<div class="st">Accuracy<b>' + acc + '%</b></div>' +
    '<div class="st">Best chain<b>×' + multOf(state.bestChain) + ' (' + state.bestChain + ')</b></div>' +
    '<div class="st">Grazes<b>' + stats.grazes + '</b></div>' +
    '<div class="st">Waves survived<b>' + stats.wavesCleared + '</b></div>' +
    '<div class="st">Time<b>' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0') + '</b></div>' +
    '<div class="st">Best score<b>' + state.best.toLocaleString() + '</b></div>';
  summaryOverlay.classList.remove('hidden');
  bossBarEl.classList.add('hidden');
  if (isBest) sfx.combo(6); else sfx.chainBreak();
}

// ---------- per-frame collision pass ----------
// Swept segment-vs-point test: at 430 u/s a bullet covers ~7 world units per 60 fps
// frame — more than the hit radius of small enemies (popcorn r=2.2 + bullet 0.9), so
// the old point test tunnelled clean through them without ever registering.
const _segA = new THREE.Vector3(), _sv = new THREE.Vector3(), _st = new THREE.Vector3();
function segDistSq(a, b, p) {
  _sv.copy(b).sub(a);
  const lenSq = _sv.lengthSq();
  let t = 0;
  if (lenSq > 1e-9) { _st.copy(p).sub(a); t = THREE.MathUtils.clamp(_st.dot(_sv) / lenSq, 0, 1); }
  _st.copy(a).addScaledVector(_sv, t);
  return _st.distanceToSquared(p);
}
export function collisions(dt) {
  if (state.mode !== 'playing') return; // no hits or scoring outside active play — bullets freeze during death slow-mo
  // player bullets vs enemies
  for (let i = state.pBullets.length - 1; i >= 0; i--) {
    const b = state.pBullets[i];
    _segA.copy(b.sprite.position); // prev position — swept test below
    b.sprite.position.addScaledVector(b.vel, dt / 1000);
    b.life -= dt;
    if (b.life <= 0 || b.sprite.position.z < -900) { scene.remove(b.sprite); state.pBullets.splice(i, 1); continue; }
    for (let j = state.enemies.length - 1; j >= 0; j--) {
      const e = state.enemies[j];
      const rr = e.radius + b.r;
      if (segDistSq(_segA, b.sprite.position, e.group.position) < rr * rr) {
        stats.hits++;
        const dir = b.vel.clone().normalize();
        scene.remove(b.sprite); state.pBullets.splice(i, 1);
        hitEnemy(e, dir, b.dmg);
        break;
      }
    }
  }
  // enemy bullets vs ship (hit / graze) — iterate a snapshot: playerHit's mercy clear
  // splices eBullets mid-iteration; entries removed meanwhile are skipped via live index
  const shipP = shipGroup.position;
  const ebSnap = state.eBullets.slice();
  for (let i = ebSnap.length - 1; i >= 0; i--) {
    const b = ebSnap[i];
    const idx = state.eBullets.indexOf(b);
    if (idx === -1) continue;
    _segA.copy(b.sprite.position); // prev position — swept ship test below (same tunneling class)
    b.sprite.position.addScaledVector(b.vel, dt / 1000);
    b.life -= dt;
    const p = b.sprite.position;
    if (b.life <= 0 || p.z > 42 || p.z < -950 || Math.abs(p.x) > CORR_X + 60 || Math.abs(p.y) > CORR_Y + 60) { removeEBullet(idx); continue; }
    const d = Math.sqrt(segDistSq(_segA, p, shipP)); // closest approach along this frame's travel
    if (d < 2.1 + b.r) {
      if (state.shieldTimer > 0) {
        spawnSparks(p, 0xc39bff, 4);
        sfx.shieldHit(); addShake(0.15, p);
        removeEBullet(idx);
      } else if (state.invuln <= 0 && state.dashIFrames <= 0) {
        removeEBullet(idx);
        playerHit(p);
        if (state.mode !== 'playing') return;
      }
    } else if (d < up.grazeRadius) {
      tryGraze(b);
    }
  }
  // enemy bodies vs ship (playing only — no free kills while dying)
  if (state.mode === 'playing') {
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      const d = e.group.position.distanceTo(shipP);
      if (d < e.radius + 2.0) {
        const dir = shipP.clone().sub(e.group.position).normalize().negate();
        if (state.dashTimer > 0 || state.shieldTimer > 0) {
          hitEnemy(e, dir, state.dashTimer > 0 ? 3 : 2); // ram damage while dashing/shielded
        } else if (state.invuln <= 0) {
          playerHit(e.group.position);
          hitEnemy(e, dir, 4);
          if (state.mode !== 'playing') return;
        } else {
          hitEnemy(e, dir, 99); // invuln window clears bodies
        }
      } else if (d < e.radius + 2.0 + up.grazeRadius && e.grazeCd <= 0) {
        // D7: ships can be grazed too — proximity pays, per-enemy cooldown
        e.grazeCd = 1500;
        stats.grazes++;
        const pts = Math.round(up.grazeScore * multOf(state.chain));
        state.score += pts; state.waveScore += pts;
        hudScore.textContent = 'SCORE ' + state.score.toLocaleString();
        if (state.score > state.best) gBestHud.textContent = 'BEST ' + state.score.toLocaleString() + ' ★';
        spawnSparks(shipP, 0x9dffb8, 2);
        const now = performance.now();
        if (now - state.grazeSfxT > 90) { sfx.graze(); state.grazeSfxT = now; }
      }
    }
  }
}

export function tryDash() {
  if (state.dashTimer > 0) return;
  if (state.dashCharges <= 0) { sfx.empty(); return; }
  state.dashCharges--;
  const mx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const my = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  if (mx || my) dashDir.set(mx, my, 0).normalize();
  else {
    dashDir.copy(aim).sub(shipGroup.position).setZ(0);
    if (dashDir.lengthSq() < 0.01) dashDir.set(0, 0, -1); else dashDir.normalize();
  }
  state.dashTimer = 170;
  state.dashIFrames = 320;
  state.fovPunch = 3.5;
  sfx.dash(); addShake(0.2);
  spawnSparks(shipGroup.position, 0x8ef0ff, 6);
}
export function tryShield() {
  if (state.shieldTimer > 0) return;
  if (state.shieldCharges <= 0) { sfx.empty(); return; }
  state.shieldCharges--;
  state.shieldTimer = 2500;
  shieldBubble.visible = true;
  sfx.shieldUp();
  spawnSparks(shipGroup.position, 0xc39bff, 8);
}

export const SHIP_SPEED = 88;
const streakMat = new THREE.LineBasicMaterial({ color: 0x8ef0ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
const streakGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -7)]);
function recycleStreak(s, far) {
  s.mesh.position.set(
    camera.position.x + (Math.random() - 0.5) * 280,
    camera.position.y + (Math.random() - 0.5) * 170,
    camera.position.z - (far ? 140 + Math.random() * 420 : 20 + Math.random() * 500)
  );
}

export function updateEnvironment(dt, t) {
  stars.rotation.y += dt * 0.00006;
  stars.position.z = (stars.position.z + dt * 0.012) % 1200;
  nebulas.forEach(n => { n.position.z += dt * 0.006; if (n.position.z > 400) n.position.z = -1600; });
  planets.forEach(p => { p.pivot.rotation.y += dt * 0.0004; });
  // Sun glow is a landing prop: at gameplay range the camera is ~16 u from this 320 u additive
  // sprite, so it fills the frustum and washes the play field; fade it out as the camera closes in.
  sunGlow.material.opacity = (0.75 + Math.sin(t * 2.2) * 0.2) * THREE.MathUtils.clamp((camera.position.length() - 60) / 160, 0, 1);

  // velocity-coupled streaks, centered on the camera (speed feel in empty space)
  const boost = Math.abs(ship.vx) * 1.5 + Math.abs(ship.vy) * 1.1 + (state.dashTimer > 0 ? 340 : 0);
  const sSpeed = 150 + boost;
  streakMat.opacity = 0.12 + Math.min(0.3, boost / 400 * 0.3);
  for (let i = state.streaks.length - 1; i >= 0; i--) {
    const s = state.streaks[i];
    s.mesh.position.z += sSpeed * dt / 1000;
    if (s.mesh.position.z > camera.position.z + 24) recycleStreak(s, true);
  }
  while (state.streaks.length < 110) {
    const line = new THREE.Line(streakGeo, streakMat);
    recycleStreak({ mesh: line }, false);
    scene.add(line);
    state.streaks.push({ mesh: line });
  }
}

export function updateParticles(dt) {
  for (let i = state.explosions.length - 1; i >= 0; i--) {
    const ex = state.explosions[i];
    ex.life -= dt / (ex.big ? 900 : 700);
    if (!ex.fadeOnly) {
      const arr = ex.object.geometry.attributes.position;
      for (let j = 0; j < ex.vel.length; j++) {
        ex.vel[j].multiplyScalar(0.985);
        arr.array[j*3]   += ex.vel[j].x * dt / 1000;
        arr.array[j*3+1] += ex.vel[j].y * dt / 1000;
        arr.array[j*3+2] += ex.vel[j].z * dt / 1000;
      }
      arr.needsUpdate = true;
    }
    ex.object.material.opacity = Math.max(0, Math.min(1, ex.life));
    if (ex.life <= 0) {
      scene.remove(ex.object);
      if (ex.object.geometry) ex.object.geometry.dispose();
      ex.object.material.dispose();
      state.explosions.splice(i, 1);
    }
  }
  for (let i = state.debris.length - 1; i >= 0; i--) {
    const d = state.debris[i];
    d.life -= dt;
    d.mesh.position.addScaledVector(d.vel, dt / 1000);
    d.vel.multiplyScalar(Math.pow(0.985, dt / 16));
    d.mesh.rotation.x += d.spin.x * dt / 1000;
    d.mesh.rotation.y += d.spin.y * dt / 1000;
    d.mesh.rotation.z += d.spin.z * dt / 1000;
    d.mesh.material.opacity = Math.max(0, Math.min(1, d.life / 1200));
    if (d.life <= 0) { scene.remove(d.mesh); d.mesh.material.dispose(); state.debris.splice(i, 1); }
  }
}

export function applyGameCamera(dt) {
  state.shakeAmp *= Math.pow(0.88, dt / 16);
  state.fovPunch *= Math.pow(0.9, dt / 16);
  const leadX = THREE.MathUtils.clamp((aim.x - ship.x) * 0.18, -14, 14);
  const leadY = THREE.MathUtils.clamp((aim.y - ship.y) * 0.14, -10, 10);
  const tx = ship.x * 0.55 + leadX * 0.5;
  const ty = ship.y * 0.55 + 1.6 + leadY * 0.4;
  const k = 1 - Math.pow(0.85, dt / 16);
  camera.position.x += (tx - camera.position.x) * k;
  camera.position.y += (ty - camera.position.y) * k;
  camera.position.z = 16;
  // directional shake: biased along the hit direction, eased out
  camera.position.x += (shakeDir.x * 0.6 + (Math.random() - 0.5) * 0.8) * state.shakeAmp * 3.2;
  camera.position.y += (shakeDir.y * 0.6 + (Math.random() - 0.5) * 0.8) * state.shakeAmp * 3.2;
  camera.lookAt(ship.x * 0.8 + leadX, ship.y * 0.8 + leadY, -70);
  camera.rotation.z += (Math.random() - 0.5) * state.shakeAmp * 0.02;
  camera.fov = 68 + state.fovPunch;
  camera.updateProjectionMatrix();
}

export const dashDir = new THREE.Vector3(0, 0, -1);
export const introduced = new Set();
