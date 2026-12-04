// Procedural WebAudio: layered SFX + adaptive music bed (module split, batch 2).
// Entirely self-contained: no state imports; the page consumes sfx / musicUpdate / musicStart.
let audioCtx = null, masterGain = null, muted = false;
function getAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.9;
      masterGain.connect(audioCtx.destination);
    } catch (e) { return null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
const rv = () => 0.96 + Math.random() * 0.08; // pitch variation
function tone(freq, dur, type, gain, slideTo, delay) {
  if (muted) return;
  const ctx = getAudio(); if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain || 0.08, t0);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  osc.connect(g).connect(masterGain);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noise(dur, gain, filterFreq, filterType, sweepTo, delay) {
  if (muted) return;
  const ctx = getAudio(); if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType || 'lowpass';
  filter.frequency.setValueAtTime(filterFreq || 900, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain || 0.14, t0);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  src.connect(filter).connect(g).connect(masterGain);
  src.start(t0);
}
export const sfx = {
  shoot()   { tone(600 * rv(), 0.07, 'square', 0.028, 230); noise(0.035, 0.02, 3200, 'highpass'); tone(120 * rv(), 0.05, 'sine', 0.05, 70); },
  hit()     { noise(0.045, 0.05, 2600, 'highpass'); tone(920 * rv(), 0.05, 'square', 0.026, 520); },
  kill(big) { noise(big ? 0.5 : 0.3, big ? 0.26 : 0.15, big ? 1400 : 900, 'lowpass', big ? 100 : 140); tone(big ? 90 : 150, big ? 0.5 : 0.26, 'sine', big ? 0.24 : 0.11, big ? 35 : 55); if (big) { noise(0.7, 0.14, 500, 'lowpass', 60, 0.08); tone(60, 0.6, 'sine', 0.18, 30, 0.05); } },
  damage()  { noise(0.4, 0.26, 400, 'lowpass', 90); tone(110, 0.35, 'sine', 0.2, 48); tone(240, 0.12, 'square', 0.05, 180, 0.03); },
  graze()   { tone(1850 * rv(), 0.05, 'sine', 0.018, 2500); },
  charge()  { tone(300, 0.4, 'sawtooth', 0.022, 900); },
  overheat(){ tone(320, 0.5, 'sawtooth', 0.06, 80); tone(880, 0.09, 'square', 0.05, 880, 0.05); tone(880, 0.09, 'square', 0.05, 880, 0.22); },
  cooled()  { tone(660, 0.1, 'triangle', 0.045, 990); },
  dash()    { noise(0.2, 0.13, 500, 'bandpass', 2600); tone(200, 0.16, 'sine', 0.05, 420); },
  shieldUp(){ tone(520, 0.3, 'triangle', 0.05); tone(660, 0.3, 'triangle', 0.045, null, 0.04); tone(784, 0.34, 'triangle', 0.04, null, 0.08); },
  shieldHit(){ noise(0.12, 0.1, 1800, 'bandpass'); tone(1200, 0.1, 'triangle', 0.04, 700); },
  shieldDown(){ tone(700, 0.24, 'triangle', 0.05, 220); },
  wave()    { tone(520, 0.1, 'triangle', 0.06, 780); tone(780, 0.14, 'triangle', 0.06, 1040, 0.11); tone(1040, 0.2, 'triangle', 0.05, 1560, 0.24); },
  boss()    { tone(82, 0.7, 'sawtooth', 0.11, 60); noise(0.5, 0.12, 300, 'lowpass', 80); tone(164, 0.5, 'square', 0.04, 122, 0.1); },
  combo(tier) { const f = 520 + tier * 140; tone(f, 0.09, 'triangle', 0.05, f * 1.5); tone(f * 1.5, 0.12, 'triangle', 0.04, f * 2, 0.07); },
  chainBreak(){ tone(400, 0.16, 'triangle', 0.035, 180); },
  pickup()  { tone(880, 0.08, 'triangle', 0.05, 1320); tone(1320, 0.12, 'triangle', 0.05, 1760, 0.07); },
  ui()      { tone(1400, 0.04, 'square', 0.02, 900); },
  empty()   { tone(180, 0.06, 'square', 0.03, 120); },
};
// adaptive music bed: drone + pulse + arp, layers follow pressure
const music = { drone: null, droneGain: null, filt: null, beat: 0, nextBeat: 0, arpStep: 0 };
export function musicStart() {
  const ctx = getAudio(); if (!ctx || music.drone) return;
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
  o1.type = 'sawtooth'; o1.frequency.value = 55;
  o2.type = 'sawtooth'; o2.frequency.value = 55.7;
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 180; filt.Q.value = 2;
  const g = ctx.createGain(); g.gain.value = 0;
  o1.connect(filt); o2.connect(filt); filt.connect(g).connect(masterGain);
  o1.start(); o2.start();
  music.drone = [o1, o2]; music.droneGain = g; music.filt = filt;
}
const PENT = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
export function musicUpdate(pressure, comboTier, now) {
  if (!music.droneGain) return;
  const target = muted ? 0 : 0.016 + pressure * 0.05;
  music.droneGain.gain.value += (target - music.droneGain.gain.value) * 0.04;
  music.filt.frequency.value += ((160 + pressure * 420) - music.filt.frequency.value) * 0.05;
  if (now < music.nextBeat) return;
  music.nextBeat = now + 460;
  music.beat++;
  if (pressure > 0.15 && music.beat % 2 === 0) noise(0.05, 0.012 + pressure * 0.02, 240, 'lowpass', 90);
  if (comboTier >= 2 && music.beat % 4 < 2) {
    const f = PENT[(music.arpStep + music.beat) % PENT.length] * (comboTier >= 4 ? 2 : 1);
    tone(f, 0.1, 'square', 0.012 + comboTier * 0.004);
    music.arpStep++;
  }
}
const muteBtn = document.createElement('button');
muteBtn.id = 'muteBtn';
muteBtn.textContent = '🔊';
muteBtn.addEventListener('click', () => {
  muted = !muted;
  muteBtn.textContent = muted ? '🔇' : '🔊';
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
});
document.body.appendChild(muteBtn);
