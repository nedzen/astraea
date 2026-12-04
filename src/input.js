// Pointer / keyboard listeners (module split, batch 2). Game-action callbacks are
// registered by the page through `hooks` — the owning functions still live in index.html
// until their own batches extract them (inversion keeps the graph acyclic).
import { state, keys, pointer } from './state.js';

export const hooks = {};
export let dragging = false; // landing-camera drag suppression; written here, read by the landing tick
let lastX = 0, lastY = 0;

addEventListener('pointermove', e => {
  pointer.x = (e.clientX / innerWidth - 0.5) * 2;
  pointer.y = (e.clientY / innerHeight - 0.5) * 2;
});
addEventListener('pointerdown', e => {
  if (state.mode === 'landing') { dragging = true; lastX = e.clientX; lastY = e.clientY; return; }
  if (state.mode !== 'playing') return;
  pointer.x = (e.clientX / innerWidth - 0.5) * 2;
  pointer.y = (e.clientY / innerHeight - 0.5) * 2;
  if (e.button === 0) { pointer.down = true; state.fireTimer = Math.min(state.fireTimer, 0); }
  if (e.button === 2) hooks.tryShield();
});
addEventListener('pointerup', e => { if (e.button === 0) pointer.down = false; dragging = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (state.mode === 'playing') {
    if (e.code === 'Space' || e.code === 'ShiftLeft') hooks.tryDash();
    if (e.code === 'KeyE') hooks.tryShield();
    if (e.code === 'Escape') hooks.pauseGame();
  } else if (state.mode === 'paused' && e.code === 'Escape') hooks.resumeGame();
  else if (state.mode === 'upgrade' && /^Digit[123]$/.test(e.code)) hooks.pickUpgrade(+e.code.slice(5) - 1);
  else if (state.mode === 'summary' && e.code === 'KeyR') hooks.restartRun();
});
addEventListener('keyup', e => { keys[e.code] = false; });
