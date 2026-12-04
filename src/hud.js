// 4/5/13. Landing HUD, game DOM helpers, HUD + threat indicators (ASTRAEA module split)
import * as THREE from 'three';
import { state, pointer, chainWindow, multOf } from './state.js';
import { clockEl, reticle, heatWrap, heatFill, heatLabel, dashPipsEl, shieldPipsEl, gComboEl, gMultEl, gChainEl, chainFillEl, bossFillEl, threatCanvas, threatCtx } from './dom.js';
import { camera, starCount, stars, planets } from './render.js';
import { shipGroup, ROLE } from './gameplay.js';

export function tickClock() {
  const d = new Date();
  clockEl.innerHTML = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() + '<br>' + d.toLocaleTimeString('en-US', { hour12: false });
}
tickClock(); setInterval(tickClock, 1000);
document.getElementById('st-stars').textContent = starCount.toLocaleString();
document.getElementById('st-planets').textContent = planets.length;


export function sizeThreatCanvas() { threatCanvas.width = innerWidth; threatCanvas.height = innerHeight; }
sizeThreatCanvas();

let lastPipsDash = '', lastPipsShield = '';
function renderPips(el, max, on, charging, cls) {
  let html = '';
  for (let i = 0; i < max; i++) {
    html += '<span class="pip' + (cls ? ' ' + cls : '') + (i < on ? ' on' : '') + (charging && i === on ? ' recharging' : '') + '"></span>';
  }
  if (el.innerHTML !== html) el.innerHTML = html;
}
export function updateHUD(dt) {
  heatFill.style.width = state.heat.toFixed(1) + '%';
  heatWrap.classList.toggle('hot', state.heat > 65 && !state.overheated);
  heatWrap.classList.toggle('overheat', state.overheated);
  heatLabel.textContent = state.overheated ? 'VENTING' : 'HEAT';
  reticle.classList.toggle('hot', state.overheated);
  const dKey = state.dashMax + ':' + state.dashCharges + ':' + (state.dashCharges < state.dashMax ? Math.floor(state.dashRechargeT / 500) : -1);
  if (dKey !== lastPipsDash) {
    lastPipsDash = dKey;
    renderPips(dashPipsEl, state.dashMax, state.dashCharges, state.dashCharges < state.dashMax, '');
  }
  const sKey = state.shieldMax + ':' + state.shieldCharges;
  if (sKey !== lastPipsShield) {
    lastPipsShield = sKey;
    renderPips(shieldPipsEl, state.shieldMax, state.shieldCharges, false, 'shield');
  }
  if (state.chain > 0) {
    gComboEl.classList.remove('hidden');
    gMultEl.textContent = '×' + multOf(state.chain);
    gChainEl.textContent = state.chain + ' CHAIN';
    chainFillEl.style.width = Math.max(0, state.chainTimer / chainWindow() * 100) + '%';
  } else {
    gComboEl.classList.add('hidden');
  }
  if (state.bossRef) bossFillEl.style.width = Math.max(0, state.bossRef.hp / state.bossRef.maxHp * 100) + '%';
}
const _tv = new THREE.Vector3();
export function drawThreats() {
  threatCtx.clearRect(0, 0, threatCanvas.width, threatCanvas.height);
  if (state.mode !== 'playing' && state.mode !== 'dying' && state.mode !== 'transitioning') return;
  const W = threatCanvas.width, H = threatCanvas.height, cx = W / 2, cy = H / 2;
  for (const e of state.enemies) {
    _tv.copy(e.group.position).project(camera);
    let px = _tv.x, py = _tv.y;
    const behind = _tv.z > 1;
    if (behind) { px = -px; py = -py; }
    const dist = e.group.position.distanceTo(shipGroup.position);
    if (!behind && Math.abs(px) < 0.93 && Math.abs(py) < 0.9 && dist < 540) continue; // visible on screen
    let dx = px, dy = -py;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const mx = cx - 34, my = cy - 34;
    const s = Math.min(mx / Math.max(Math.abs(dx), 1e-6), my / Math.max(Math.abs(dy), 1e-6));
    const ax = cx + dx * s, ay = cy + dy * s;
    const alpha = THREE.MathUtils.clamp(1.1 - dist / 640, 0.3, 0.9);
    const size = e.role === 'boss' ? 15 : 9;
    threatCtx.save();
    threatCtx.translate(ax, ay);
    threatCtx.rotate(Math.atan2(dy, dx));
    threatCtx.globalAlpha = alpha;
    threatCtx.fillStyle = ROLE[e.role].css;
    threatCtx.beginPath();
    threatCtx.moveTo(size, 0);
    threatCtx.lineTo(-size * 0.7, size * 0.62);
    threatCtx.lineTo(-size * 0.7, -size * 0.62);
    threatCtx.closePath();
    threatCtx.fill();
    threatCtx.restore();
  }
}

export function updateReticle() {
  const px = (pointer.x + 1) / 2 * innerWidth;
  const py = (pointer.y + 1) / 2 * innerHeight;
  reticle.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-50%)';
}
