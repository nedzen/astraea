# WORK BRIEF — ASTRAEA gameplay re-implementation

You are a coding worker. This brief is self-contained. Work in `/Users/marius/Sites/astro-site`.

## Goal
Re-implement the gameplay of the ASTRAEA WebGL space shooter (`index.html`) from an underwhelming prototype into a complete, juicy arcade loop — keeping the existing visual identity (starfield, planets, ship model, nebulae, landing page).

## Inputs (read first, in this order)
1. `/Users/marius/Sites/astro-site/REDESIGN-RESEARCH.md` — full research: §1 diagnosis of the current build, §2 genre findings (26 cited sources), §3.2 design pillars, §3.3 locked decisions D1–D7. This is your design authority.
2. `/Users/marius/Sites/astro-site/index.html` — current build (729 lines, single file, Three.js 0.160 via importmap from unpkg, procedural WebAudio SFX, adaptive DPR guard).

## Harness / caller
- Profile/harness: omp (you).
- Caller: agent `hermes` (HQ), pane `wV:p1C`.
- To ask HQ or report back:
  `herdr agent prompt wV:p1C "<message>" --wait --timeout 120000`
- If you hit an approval dialog you cannot resolve, switch to auto-approve/YOLO mode in your own UI if available; otherwise ask HQ.

## Locked design decisions (HQ-chosen defaults — do not re-litigate, ask HQ if you strongly disagree)
- **D1 Controls**: crisp arcade — WASD/arrows move, mouse aims, shots travel to cursor. No movement inertia. Ship banks toward cursor; facing decoupled from aim.
- **D4 Fire model**: heat bar. Firing builds heat; overheat = short lockout with clear feedback (Threshold-style pacing resource). Replaces the current 190ms auto-fire metronome.
- **D3 Enemy roster**: 3–4 roles — *pressure* (aimed fire), *area denial* (static patterns), *elite* (dense patterns, high HP), *popcorn* (weak swarm). Plus a **boss every 5 waves** (attack rotation every 5–10s, each attack feels different, more aggressive as HP drops).
- **D5 Space**: keep 3D but constrain the play volume to a readable lane-like corridor. Add screen-space threat indicators for off-corridor/off-screen enemies (project to 2D, always-on-top arrows).
- **D2 Meta**: light — persistent best score (localStorage) + post-run summary (kills, accuracy, best chain, waves survived) + **upgrade choice at wave milestones** (pick 1 of 3 offered mods).
- **D7 Graze**: yes — enemy bullets/ships passing within a graze radius of the player award bonus score + a small feedback beat (spark/pitch blip). This is the 3D analog of shmup grazing and the "get paid to be brave" mechanic.
- **D6 Structure**: keep single-file `index.html`, organized in clearly labeled sections. No build tools, no npm, no bundler. Keep the importmap-CDN approach (three@0.160.0 from unpkg; add `"three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"` for postprocessing imports).

## Gameplay spec (what "done" means mechanically)
1. **Core feel first** (Nova Drift doctrine): movement + firing must feel great before systems stack. Crisp response, normalized diagonals, no lag.
2. **Feedback layer**: hit-stop (2–4 frames freeze on kill, severity-scaled), enemy white-flash + knockback on hit, directional camera shake with a defined intensity language (player hurt > boss kill > normal kill > pickup), muzzle kick/recoil, score popups.
3. **Enemies shoot back**: aimed / static / random bullet pattern primitives, layered (aimed forces movement, static constrains it). Every dangerous action telegraphed (charge glow + sound) before firing. Enemy bullets color-coded by behavior, bright core + dark rim (value contrast), visually distinct from player fire and from space debris. Small/fast bullets render over big/slow ones.
4. **Wave system**: sawtooth difficulty — pressure ramps within a wave, releases on clear, next wave's floor is higher. Wave = role composition, not just count. Introduce a new mechanic/enemy every ~3 waves (curiosity engine). Wave-clear beat: brief calm + score summary popup.
5. **Scoring**: combo chain with decaying window (~2s, tightening per wave), risk-scaled base points (distance/position), graze bonus, multiplier visible in HUD.
6. **Player resources**: 3 lives + dash (i-frames, cooldown charges) + shield charge (hoardable — spent at dense moments). Heat bar per D4.
7. **Readability**: off-corridor threat arrows, velocity-coupled particle streaks for speed feel (particles centered on camera), low-contrast midtone backdrop behind the gameplay layer, depth-sorted threats.
8. **Death → restart loop**: run summary screen, best score always visible, restart in <1s (no reload, no loading).
9. **Rendering upgrades**: bloom pipeline (EffectComposer + UnrealBloomPass, HalfFloatType render targets, blur sigma = radius/3 to avoid square halos), selective bloom for emissive objects (layers technique), NeutralToneMapping. Keep the adaptive-DPR guard; make bloom/glow layers quality-tier toggles. Target 60fps on Apple Silicon.
10. **Audio**: procedural WebAudio only (no asset files). Layered SFX (base + punch + detail per sound), pitch-varied repeats, rising pitch per combo step, stingers on wave-start/boss/combo milestones, adaptive music bed that adds layers with wave pressure. Keep the mute button.
11. **Keep the landing page** (ASTRAEA — Infinity Drift intro, orbiting planets) and wire "Enter the drift" into the new game loop.

## Implementation order
1. Read REDESIGN-RESEARCH.md fully.
2. `cp index.html legacy-v1.html` (backup BEFORE any edit).
3. Build in the spec order above (feel → feedback → enemies → waves → scoring → resources → readability → meta → rendering/audio polish). Test the loop as you go.
4. Verify (see Done when).
5. Write HANDOFF.md and report to HQ.

## Verification (harness)
- Extract the `<script type="module">` body to a temp `.mjs` and run a parse check (`node --check` or equivalent) — zero syntax errors.
- Serve the folder (`python3 -m http.server 8080` from the project dir) and confirm the page loads without console errors. Use a headless browser if one is available on this machine (check for `agent-browser`, `lightpanda`, or playwright/puppeteer); if none is available, write an explicit manual test checklist in HANDOFF.md instead — do not skip verification, do not fabricate results.
- Manual play-test checklist must cover: move/aim/fire feel, heat overheat, enemy telegraphs + shooting, wave sawtooth, combo + graze scoring, dash/shield, boss on wave 5, death → summary → instant restart, best-score persistence.

## Done when (artifacts — absolute paths)
1. `/Users/marius/Sites/astro-site/legacy-v1.html` — untouched backup of the original.
2. `/Users/marius/Sites/astro-site/index.html` — re-implemented game meeting the spec above.
3. `/Users/marius/Sites/astro-site/HANDOFF.md` — what was built, verification results (real output only), deviations from this brief with reasons, open items / known gaps.
4. Report posted to HQ via `herdr agent prompt wV:p1C ...` with the HANDOFF.md path.

## Do not
- Do not drive HQ or ask HQ to run tools for you.
- Do not paste full transcripts back — handoff is the file + a short report message.
- Do not delete or rewrite the landing page section.
- Do not introduce npm/build steps — single file, CDN importmap only.
- Do not report success without real verification output (parse check + serve check, or documented manual checklist).