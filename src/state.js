// Shared mutable run state + in-place-mutated shared objects (module split, batch 1).
// Reassigned scalars/arrays live as properties of `state`; objects that are only ever
// mutated in place are direct exports. Declarations only — no logic lives here.
export const state = {
  mode: 'landing', // landing | overlay | transitioning | playing | paused | upgrade | dying | summary
  transition: 0,
  score: 0, wave: 1, lives: 3, gameTime: 0,
  best: 0,
  chain: 0, chainTimer: 0, bestChain: 0, chainWindowMul: 1,
  heat: 0, overheated: false, fireTimer: 0,
  dashCharges: 2, dashMax: 2, dashRechargeT: 0, dashTimer: 0, dashIFrames: 0,
  shieldCharges: 1, shieldMax: 3, shieldTimer: 0,
  invuln: 0,
  enemies: [], pBullets: [], eBullets: [], explosions: [], debris: [], streaks: [],
  waveQueue: [], waveTimer: 0, waveState: 'idle', waveElapsed: 0, waveDuration: 30, waveScore: 0,
  waveRampFire: 1, waveRampSpeed: 1,
  bossRef: null, bossIndex: 0,
  freezeUntil: 0, slowUntil: 0, timeScale: 1,
  shakeAmp: 0,
  fovPunch: 0, shipKick: 0,
  bannerTimer: 0,
  currentOffers: [],
  lastMult: 1, grazeSfxT: 0, muzzleT: 0,
  deathT: 0,
  bloomOn: true,
};
export const up = { // upgrade-derived stats
  fireInterval: 115, heatPerShot: 6.4, bulletDmg: 1, bulletSpeed: 430, bulletRadius: 0.9,
  streams: 1, streamSpread: 0.05, overheatResume: 32, coolMul: 1,
  grazeRadius: 8, grazeScore: 15, dashRechargeMs: 2600,
};
export const stats = { kills: 0, shots: 0, hits: 0, grazes: 0, wavesCleared: 0, t0: 0 };
export const taken = {};
export const keys = {};
export const pointer = { x: 0, y: 0, down: false };

// pure helpers over state (shared by HUD, flow, scoring)
export function chainWindow() { return Math.max(1050, 2200 - (state.wave - 1) * 110) * state.chainWindowMul; }
export function multOf(c) { return Math.min(8, 1 + Math.floor(c / 4)); }
