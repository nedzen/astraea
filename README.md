# ASTRAEA — Infinity Drift

A single-page 3D arcade space shooter: a drifting starfield, orbiting planets, procedural WebAudio sound, and selective bloom. Built with Three.js r160 loaded via an import map — **no build step, no bundler, no npm dependencies in-repo**.

**[▶ Play in the browser](https://nedzen.github.io/astraea/)** — hosted on GitHub Pages, nothing to install.

![ASTRAEA gameplay — WARDEN boss fight](media/gameplay.gif)

Longer cut (75 s — landing → wave-5 WARDEN fight): [media/gameplay.mp4](media/gameplay.mp4)

## Play

ES modules need a real HTTP origin (they won't load from `file://`), so serve the folder:

```sh
python3 -m http.server 8090
# open http://localhost:8090
```

Port 8090 is suggested to avoid colliding with a local embedding server that occupies 8080.

Jump straight to a wave for testing or recording: append `?wave=N` (e.g. `http://localhost:8090/?wave=5` for the WARDEN boss). Adding `&debug` exposes a small QA bridge (`window.__astraeb`) used by the headless verification harness.

### Controls

| Input | Action |
|---|---|
| WASD / arrows | Move |
| Mouse | Aim (ship banks toward the cursor) |
| Hold left mouse | Fire (heat-limited) |
| Space / Shift | Dash (i-frames, 2 charges) |
| Right mouse / E | Shield (hoardable charge) |
| Esc | Pause |
| R | Restart after death |
| B | Toggle bloom on the landing page (debug) |

## Layout

```
index.html        landing markup, styles, import map, mounts game.js
game.js           bootstrap, game tick, landing/transition, run flow, main loop
src/state.js      shared run state + pure helpers (chain window, multiplier)
src/audio.js      procedural WebAudio SFX + adaptive music bed
src/input.js      pointer/keyboard listeners + action hooks registry
src/dom.js        cached element references
src/render.js     renderer, scene, environment, selective bloom, camera helpers
src/gameplay.js   ship, feedback, enemies, waves, combat, dash/shield, particles
src/hud.js        HUD, threat arrows, reticle
HANDOFF.md        build history, verification log, known gaps
```

## Gameplay

Waves escalate through enemy roles (popcorn swarm, aimed pressure, area-denial, elites) with a boss every 5th wave. A heat bar limits sustained fire and locks out on overheat (VENTING) until it cools. Dash grants i-frames; the shield charge is hoardable for dense moments. Kills chain a decaying combo multiplier; grazing bullets and hulls pays bonus score. Every third wave offers a 1-of-3 upgrade. Best score persists in `localStorage['astraeb_best']`.

## Verification

- Parse: `node --check` clean on `game.js` and all `src/*.js`.
- Module graph: headless load (lightpanda + WebGL stub) evaluates all modules with zero errors.
- Browser smoke (headless Chromium): entry → fire/heat → overheat/recovery → damage → death → summary → `R` restart without reload → best-score persistence → clean quit, with zero console/page errors.

## Known issues

- **Accuracy can show 0%** at high shot volume (rounding of `hits/shots`).
- **Ship can sit at the frame edge** when clamped at the corridor limit (camera lead is ±14 units).
- **Wave-3 upgrade overlay** is code-reviewed but was not observed on screen during automated runs.

## Credits

Design and gameplay per `WORK-BRIEF.md` / `REDESIGN-RESEARCH.md`. Rendering uses Three.js r160 (MIT) from unpkg at runtime.
