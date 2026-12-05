// 17-20. Game tick, landing/transition, run flow, main loop (ASTRAEA module split)
import * as THREE from 'three';
import { state, up, stats, taken, keys, multOf } from './src/state.js';
import { sfx, musicStart, musicUpdate } from './src/audio.js';
import { hooks, dragging } from './src/input.js';
import { landingEl, gameHud, reticle, fadeVeil, gameOverlay, gTitle, gHint, gBest, gStart, gQuit, hudScore, gBestHud, hudLives, heatWrap, bossBarEl, upgradeOverlay, summaryOverlay, sRestart, sBase } from './src/dom.js';
import { renderer, scene, camera, stars, sunGlow, planets, CORR_X, CORR_Y, buildBloom, syncComposerSizes, renderFrame, adaptiveDPR } from './src/render.js';
import { aim, ship, shipGroup, engineGlow, engineLight, shieldBubble, muzzleFlash, SHIP_SPEED, dashDir, introduced, updateAim, applyGameCamera, updateEnemy, tryFire, updateWave, collisions, updateEnvironment, updateParticles, clearEnemies, startWave, pickUpgrade, tryDash, tryShield, showSummary } from './src/gameplay.js';
import { updateHUD, drawThreats, updateReticle, sizeThreatCanvas } from './src/hud.js';

try { state.best = parseInt(localStorage.getItem('astraeb_best') || '0', 10) || 0; } catch (e) { state.best = 0; }

// QA/attract hook: ?wave=N starts the next run at wave N (video recording, boss/smoke tests)
const START_WAVE = Math.max(1, Math.min(99, parseInt(new URLSearchParams(location.search).get('wave') || '1', 10) || 1));

// landing camera drag (kept)
let az = 0, el = 0.22, targetAz = 0, targetEl = 0.22, targetDist = 260;
addEventListener('wheel', e => { if (state.mode === 'landing') targetDist = Math.max(120, Math.min(700, targetDist + e.deltaY * 0.35)); }, { passive: true });

let lastTime = performance.now();

function gameTick(dt, t) {
  if (dt <= 0) return; // hit-stop freeze: render continues, world holds
  state.gameTime += dt;
  updateAim();

  // --- ship movement: crisp, normalized diagonals, no inertia (D1) ---
  let mx = 0, my = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
  if (keys['KeyW'] || keys['ArrowUp']) my += 1;
  if (keys['KeyS'] || keys['ArrowDown']) my -= 1;
  if (mx !== 0 && my !== 0) { mx *= 0.7071; my *= 0.7071; }
  ship.vx = mx * SHIP_SPEED; ship.vy = my * SHIP_SPEED;
  let nx = ship.x + ship.vx * dt / 1000;
  let ny = ship.y + ship.vy * dt / 1000;
  if (state.dashTimer > 0) {
    state.dashTimer -= dt;
    nx = ship.x + dashDir.x * 255 * dt / 1000;
    ny = ship.y + dashDir.y * 255 * dt / 1000;
  }
  ship.x = THREE.MathUtils.clamp(nx, -CORR_X, CORR_X);
  ship.y = THREE.MathUtils.clamp(ny, -CORR_Y, CORR_Y);
  state.shipKick *= Math.pow(0.85, dt / 16);
  shipGroup.position.set(ship.x, ship.y, state.shipKick);

  // bank toward cursor; facing decoupled from aim via separate yaw/pitch channels
  const aimLeanX = THREE.MathUtils.clamp((aim.x - ship.x) * 0.004, -0.32, 0.32);
  const aimLeanY = THREE.MathUtils.clamp((aim.y - ship.y) * 0.003, -0.22, 0.22);
  const rollT = -mx * 0.5 + aimLeanX * 0.6;
  const pitchT = my * 0.22 - aimLeanY * 0.5;
  const yawT = aimLeanX * 1.1;
  const ms = Math.min(1, dt * 0.012);
  ship.roll += (rollT - ship.roll) * ms;
  ship.pitch += (pitchT - ship.pitch) * ms;
  ship.yaw += (yawT - ship.yaw) * ms;
  shipGroup.rotation.z = -ship.roll;
  shipGroup.rotation.x = ship.pitch;
  shipGroup.rotation.y = ship.yaw;

  engineGlow.scale.setScalar(1.9 + Math.sin(t * 22) * 0.45 + Math.random() * 0.3 + (state.dashTimer > 0 ? 2.6 : 0));
  engineLight.intensity = 10 + Math.random() * 5 + (state.dashTimer > 0 ? 22 : 0);

  // --- resources ---
  if (state.invuln > 0) state.invuln -= dt;
  if (state.dashIFrames > 0) state.dashIFrames -= dt;
  if (state.shieldTimer > 0) {
    state.shieldTimer -= dt;
    shieldBubble.material.opacity = 0.13 + Math.sin(t * 9) * 0.05 + (state.shieldTimer < 600 ? Math.sin(t * 40) * 0.08 : 0);
    if (state.shieldTimer <= 0) { shieldBubble.visible = false; sfx.shieldDown(); }
  }
  if (state.dashCharges < state.dashMax) {
    state.dashRechargeT += dt;
    if (state.dashRechargeT >= up.dashRechargeMs) { state.dashCharges++; state.dashRechargeT = 0; sfx.ui(); }
  }
  if (state.muzzleT > 0) { state.muzzleT -= dt; if (state.muzzleT <= 0) muzzleFlash.visible = false; }
  shipGroup.visible = state.mode === 'dying' ? false : (state.invuln > 0 ? (Math.floor(performance.now() / 80) % 2 === 0) : true);

  tryFire(dt);

  // --- waves / enemies / combat ---
  updateWave(dt);
  for (let i = state.enemies.length - 1; i >= 0; i--) updateEnemy(state.enemies[i], dt, t);
  collisions(dt);

  // --- combo decay ---
  if (state.chain > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) { state.chain = 0; state.lastMult = 1; sfx.chainBreak(); }
  }

  updateEnvironment(dt, t);
  updateParticles(dt);
  updateHUD(dt);

  const pressure = state.mode === 'playing' ? Math.min(1, state.enemies.length / 9 + (state.wave - 1) * 0.04) : 0.1;
  musicUpdate(pressure, multOf(state.chain) - 1, performance.now());
}

function landingTick(dt, t) {
  if (!dragging) { targetAz = Math.sin(t * 0.18) * 0.24; targetEl = 0.22 + Math.sin(t * 0.13) * 0.05; }
  az += (targetAz - az) * 0.06;
  el += (targetEl - el) * 0.06;
  camera.position.set(Math.sin(az) * Math.cos(el) * targetDist, Math.sin(el) * targetDist + 6, Math.cos(az) * Math.cos(el) * targetDist);
  camera.lookAt(0, 0, 0);
  camera.fov = 62; camera.updateProjectionMatrix();
  planets.forEach((p, i) => { p.pivot.rotation.y = t * p.speed + i * 1.3; p.mesh.rotation.y += dt * 0.0012; });
  stars.rotation.y = t * 0.006;
  stars.rotation.x = Math.sin(t * 0.07) * 0.02;
  sunGlow.material.opacity = 0.75 + Math.sin(t * 2.2) * 0.2;
}
function transitionTick(dt) {
  state.transition = Math.min(1, state.transition + dt / 900);
  const ease = 1 - Math.pow(1 - state.transition, 3);
  const targetPos = new THREE.Vector3(ship.x * 0.55, ship.y * 0.55 + 1.6, 16);
  const targetLook = new THREE.Vector3(ship.x * 0.8, ship.y * 0.8, -70);
  camera.position.lerp(targetPos, ease);
  const look = new THREE.Vector3(0, 0, 0).lerp(targetLook, ease);
  camera.lookAt(look);
  camera.fov = 62 + (68 - 62) * ease;
  camera.updateProjectionMatrix();
  if (state.transition >= 1) state.mode = 'playing';
}

function clearRunEntities() {
  clearEnemies();
  for (const b of state.pBullets) scene.remove(b.sprite);
  for (const b of state.eBullets) scene.remove(b.sprite);
  for (const ex of state.explosions) { scene.remove(ex.object); if (ex.object.geometry) ex.object.geometry.dispose(); ex.object.material.dispose(); }
  for (const d of state.debris) { scene.remove(d.mesh); d.mesh.material.dispose(); }
  state.pBullets = []; state.eBullets = []; state.explosions = []; state.debris = [];
  for (const s of state.streaks) scene.remove(s.mesh);
  state.streaks = [];
  state.waveQueue = []; state.waveState = 'idle';
}
function resetUpgrades() {
  up.fireInterval = 115; up.heatPerShot = 6.4; up.bulletDmg = 1; up.bulletSpeed = 430; up.bulletRadius = 0.9;
  up.streams = 1; up.streamSpread = 0.05; up.overheatResume = 32; up.coolMul = 1;
  up.grazeRadius = 8; up.grazeScore = 15; up.dashRechargeMs = 2600;
  state.chainWindowMul = 1;
  for (const k in taken) delete taken[k];
  state.currentOffers = [];
}
function resetRun() {
  clearRunEntities();
  state.score = 0; state.wave = 1; state.lives = 3; state.gameTime = 0;
  state.chain = 0; state.chainTimer = 0; state.bestChain = 0; state.lastMult = 1;
  state.heat = 0; state.overheated = false; state.fireTimer = 0;
  state.dashMax = 2; state.dashCharges = 2; state.dashRechargeT = 0; state.dashTimer = 0; state.dashIFrames = 0;
  state.shieldMax = 3; state.shieldCharges = 1; state.shieldTimer = 0; shieldBubble.visible = false;
  state.invuln = 1500;
  stats.kills = 0; stats.shots = 0; stats.hits = 0; stats.grazes = 0; stats.wavesCleared = 0; stats.t0 = performance.now();
  resetUpgrades();
  introduced.clear();
  state.bossIndex = 0; state.bossRef = null;
  bossBarEl.classList.add('hidden');
  ship.x = 0; ship.y = 0; ship.vx = 0; ship.vy = 0; ship.roll = 0; ship.pitch = 0; ship.yaw = 0;
  shipGroup.position.set(0, 0, 0);
  shipGroup.rotation.set(0, 0, 0);
  shipGroup.visible = true;
  state.shakeAmp = 0; state.fovPunch = 0; state.shipKick = 0; state.timeScale = 1; state.freezeUntil = 0; state.slowUntil = 0;
  hudScore.textContent = 'SCORE 0';
  gBestHud.textContent = 'BEST ' + state.best.toLocaleString();
  hudLives.textContent = '♥♥♥';
  heatWrap.classList.remove('hot', 'overheat');
  gameHud.classList.remove('hidden');
  summaryOverlay.classList.add('hidden');
  upgradeOverlay.classList.add('hidden');
  gameOverlay.classList.add('hidden');
  reticle.classList.add('on');
  landingEl.classList.add('hidden');
  startWave(START_WAVE);
}
function startRun() {
  musicStart();
  resetRun();
  fadeVeil.style.opacity = '1';
  state.mode = 'transitioning';
  state.transition = 0;
  requestAnimationFrame(() => { requestAnimationFrame(() => { fadeVeil.style.opacity = '0'; }); });
}
function showGameOverlay(show, title, hint, btnLabel) {
  gameOverlay.classList.toggle('hidden', !show);
  if (show) {
    gTitle.textContent = title;
    gHint.innerHTML = hint;
    gStart.textContent = btnLabel || 'Start flight';
    gBest.classList.toggle('hidden', state.best <= 0);
    if (state.best > 0) gBest.textContent = 'BEST ' + state.best.toLocaleString();
  }
}
function pauseGame() {
  state.mode = 'paused';
  reticle.classList.remove('on');
  showGameOverlay(true, 'Paused', 'Press Esc or Resume to continue', 'Resume');
}
function resumeGame() {
  state.mode = 'playing';
  gameOverlay.classList.add('hidden');
  reticle.classList.add('on');
}
function quitToBase() {
  clearRunEntities();
  state.mode = 'landing';
  gameHud.classList.add('hidden');
  summaryOverlay.classList.add('hidden');
  upgradeOverlay.classList.add('hidden');
  bossBarEl.classList.add('hidden');
  reticle.classList.remove('on');
  shieldBubble.visible = false;
  shipGroup.visible = true;
  landingEl.classList.remove('hidden');
  showGameOverlay(false);
  camera.fov = 62; camera.updateProjectionMatrix();
}
function restartRun() {
  sfx.ui();
  summaryOverlay.classList.add('hidden');
  startRun();
}

// ---------- wiring ----------
document.querySelector('.landing .cta .btn.primary').addEventListener('click', e => {
  e.preventDefault();
  sfx.ui();
  landingEl.classList.add('hidden');
  reticle.classList.remove('on');
  showGameOverlay(true, 'Enter the drift',
    'WASD / arrows move · mouse aims · hold LMB to fire<br>SPACE dash (i-frames) · RMB shield · watch the heat bar — it locks when it spikes<br>graze enemy fire for bonus score · chain kills for the multiplier',
    'Start flight');
  state.mode = 'overlay';
});
gStart.addEventListener('click', () => {
  if (state.mode === 'paused') { resumeGame(); return; }
  if (state.mode === 'playing' || state.mode === 'transitioning') return;
  sfx.ui();
  startRun();
});
gQuit.addEventListener('click', () => { sfx.ui(); quitToBase(); });
sRestart.addEventListener('click', restartRun);
sBase.addEventListener('click', () => { sfx.ui(); quitToBase(); });

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  const now = performance.now();
  const rawDt = Math.min(50, now - lastTime); lastTime = now;
  adaptiveDPR();

  if (now > state.slowUntil) state.timeScale = 1;
  let dt = rawDt;
  if (now < state.freezeUntil) dt = 0;           // hit-stop: world holds, rendering continues
  else dt = rawDt * state.timeScale;             // slow-mo

  if (state.mode === 'landing') {
    landingTick(rawDt, t);
    musicUpdate(0, 0, performance.now()); // bed idles out on the landing view
  } else if (state.mode === 'overlay' || state.mode === 'paused' || state.mode === 'upgrade' || state.mode === 'summary') {
    musicUpdate(0, 0, performance.now()); // frozen world under the overlay — bed idles out
  } else {
    gameTick(dt, t);
    if (state.mode === 'transitioning') transitionTick(rawDt);
    else applyGameCamera(rawDt);
    if (state.mode === 'playing' || state.mode === 'transitioning') updateReticle();
    if (state.mode === 'dying') {
      state.deathT += rawDt;
      if (state.deathT > 1500) showSummary();
    }
  }
  drawThreats();
  renderFrame();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  syncComposerSizes();
  sizeThreatCanvas();
});
addEventListener('keydown', e => {
  if (e.code === 'KeyB' && state.mode === 'landing') { state.bloomOn = !state.bloomOn; } // debug toggle
});

Object.assign(hooks, { tryDash, tryShield, pauseGame, resumeGame, pickUpgrade, restartRun }); // input hooks: owning functions are hoisted declarations in this module

// Dev/QA bridge — gated behind ?debug, inert for players. Lets headless harnesses
// and the video recorder read live enemy screen positions for perfect-aim automation.
if (new URLSearchParams(location.search).has('debug')) {
  const _dv = new THREE.Vector3();
  window.__astraeb = {
    mode: () => state.mode,
    enemies: () => state.enemies.filter(e => !e.dead).map(e => {
      _dv.copy(e.group.position).project(camera);
      return {
        x: (_dv.x + 1) / 2 * innerWidth, y: (1 - _dv.y) / 2 * innerHeight,
        z: e.group.position.z, r: e.radius, role: e.role, behind: _dv.z > 1,
      };
    }),
  };
}

buildBloom();
animate();
