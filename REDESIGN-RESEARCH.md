# ASTRAEA Redesign — Research Document

Date: 2026-12-04 · Subject: re-imagining the Space-Invaders-style WebGL game in `index.html`
Status: research phase complete → input for planning phase

---

## 1. Diagnosis: why the current build feels underwhelming

Read directly from the code (`index.html`, 729 lines):

| Problem | Evidence in code |
|---|---|
| **Enemies are inert obstacles** | Invaders only fly toward the player (+z), sway sinusoidally, and gently home (`inv.position.x += (ship.x - inv.position.x) * 0.0023 * dt`). They never shoot. Damage only via collision (`dist < 9`) or passing (`z > 80`). No threats, no decisions, no patterns. |
| **Player has zero agency** | Auto-fire every 190 ms (`cooldown = 190`), aim = mouse position mapped to a fixed plane, random spread ±0.06 on every bullet. No dash, no bombs, no focus mode, no resources. The player watches, they don't play. |
| **No escalation structure** | Wave = `min(4 + wave*2, 14)` enemies, speed `46 + wave*8`. One enemy type, forever. No new mechanics, no elites, no bosses, no variety of pressure. |
| **Arbitrary hit logic** | Player hit radius 9 regardless of enemy size or angle; enemy hit radius `4.4*scale + 1.4` sphere. No graze, no partial damage, no clarity about what killed you. |
| **No mastery loop** | Score = `25 * wave` flat. No combo, no multiplier, no near-miss reward, no personal-best pressure, nothing to improve at. Death → "Drift ended" → same thing again. |
| **Weak feedback layer** | Particle explosions + 5 synth SFX exist, but no hit-stop, no enemy flash/knockback, no camera shake semantics, no score feedback beyond a DOM popup. |
| **Camera fights readability** | FOV oscillates ±1.6° continuously (`camera.fov = 70 + Math.sin(t*1.6)*1.6`), camera lags ship at 0.62 factor — motion without purpose, not motion with meaning. |

**Core verdict:** the aesthetic layer (starfield, planets, ship model, nebulae) is done. The gameplay skeleton is empty. This is not a polish problem — it's a design-void problem. The re-implementation should be built around a real core loop, not by patching the current one.

---

## 2. What makes this genre work — research findings

### 2.1 Core loop & difficulty (Space Invaders → Galaga lineage)

- **Space Invaders' famous difficulty curve was an accident kept on purpose**: enemies sped up as the player cleared them, then reset each wave, with each wave's start slightly harder than the last. Difficulty "slides up an axis" within a wave, then drops — a sawtooth the player learns to ride.
  — https://thegamedesignforum.com/features/rd_hl_1.html
- **The obstacle axis vs the ability axis**: Space Invaders only varied obstacles (enemy count/speed). Galaga added the *ability* axis — power-ups that change what the player can do (double ship = double firepower, double hitbox). Powers are "a back door into the obstacle axis," but they create decisions.
  — https://thegamedesignforum.com/features/rd_hl_1.html
- **Galaga's tractor beam → dual fighter** is the canonical risk/reward: sacrificing a life to rescue your ship gives 2× firepower at 2× vulnerability. Layered on top: *when* to engage (early safety vs CHALLENGING STAGE timing). A single mechanic generating a decision stack.
  — https://namcompendium.wordpress.com/2018/05/18/namcompendium-7-galaga/
- **The "fake out"** (Galaga, first shmup where enemy AI commits to a plotted course): enemies lock onto your position, so you can bait them left then dart right — mastery = exploiting AI commitment. Readable, exploitable enemy AI *is* the skill ceiling.
  — https://www.gamedeveloper.com/design/galaga-when-going-left-isn-t-always-right
- **Atari Arcade Game Design ch.10**: difficulty must follow a *positive monotonic curve* (flat = boring, spiky = feels like a trick); reward progression with bonus lives/points at thresholds; "rewards for winning outweigh the disappointment of losing"; eliminating enemies is itself the scorekeeping device; the genre's appeal = *curiosity* — "what will the next wave's tactics look like?" Variety per level is the retention engine. Threshold's overheat mechanic shows firing can be a *resource* (pace control), not just a button.
  — https://www.atariarchives.org/agagd/chapter10.php
- **Space Invaders' full mechanics breakdown** (ongamedesign): one bullet on screen at a time (forces accuracy + pacing), bunkers as *depleting* cover, UFO mystery bonus (variable reward), risk-scaled scoring (harder-to-hit = more points), enemies that shoot back. Note what the current build dropped: enemies shooting back, cover, single-bullet tension, mystery bonus.
  — https://www.ongamedesign.net/stealing-game-design-properly-part-2a/

**Takeaway for ASTRAEA:** keep the sawtooth difficulty wave (build tension within a wave, release, reset slightly harder), add an ability/upgrade axis, give enemies committed-but-readable AI the player can outplay, and reward risk with score.

### 2.2 Enemy & pattern design (shmup/bullet-hell doctrine)

From Boghog's bullet-hell shmup 101 (the most systematic source found) — https://www.shmups.wiki/library/Boghog%27s_bullet_hell_shmup_101

- **Movement first**: the player's movement must be seamless, consistent, direction-normalized, and *inertia-free* (even slight acceleration reads as lag to experienced players). In 3D this maps to: ship response should be crisp and predictable; "drift" physics is a deliberate identity choice (Nova Drift), not a default.
- **Enemy roles** (mix per level):
  - *Pressure* — forces the player to keep moving (aimed fire).
  - *Area denial* — blocks space (static patterns/walls).
  - *Direct challenge* — elites with dense patterns.
- **Dynamic enemy design**: every enemy must matter whether killed fast or left alive. Design three states per enemy: *optimal kill* (reward for quick dispatch), *average kill* (intended behavior), *slow kill* (consequence of ignoring — e.g. it escapes, reinforces, or traps space). "Never let the player feel like their actions don't matter." Ketsui = aggression clears the screen; Tyrian 2000 = ignoring enemies is sometimes correct. Both are valid when intentional.
- **Pattern types**: only three primitives — *aimed* (tracks player, creates pressure), *static* (predetermined, creates obstacles/beauty), *random* (variety, use carefully — unfair if dominant). Layer aimed + static: aimed bullets force movement, static bullets constrain it.
- **Visibility rules**: light cores next to dark borders (value contrast); color-code by behavior; bullets should show direction (elongated/shaped, not anonymous dots); small/fast bullets render *over* big/slow ones (never hide information); low-contrast midtone background so extreme values pop. Reds/pinks/purples dominate the genre because they don't clash with explosion gold or item yellow.
- **Lanes & flow**: think of dense encounters as lanes the player opt into (safe-but-poor vs risky-but-rich). Spawn rhythm: Toaplan pattern — alternate spawns left/right to force movement and rhythm; overlap waves so killing one fast buys a cleaner screen before the next (aggression is rewarded); avoid vertical stacks and border traps; stagger high-HP spawns so priorities are obvious.
- **Popcorn enemies**: weak, low-HP enemies clustered around the core layer add extra decisions without disrupting flow. Keep their HP minimal; consider making them invulnerable until they fire once (guarantees telegraphing).

From Touhou lessons — https://paperdino.com/2009/09/23/imperishable-lessons-what-i-learned-from-touhou/
- **Comprehensible patterns = fair failure**. If the player doesn't understand why they died, they don't retry; if they understand, "it might be hard but I know what to fix."
- Board readable at a glance: vary the *look* of bullets by function; color-group same-behaving bullets.

Boss design — https://shmups.system11.org/viewtopic.php?t=44816
- Cardinal rule: **force the player to stay alert**. Rotate attacks every 5–10 s; each new attack must *feel* different (different decisions required), not just faster or a different color. Boss gets more aggressive as it dies.

**Takeaway for ASTRAEA:** the current single octahedron enemy must become a roster: 3–5 roles with distinct silhouettes, colors, and fire behaviors; each wave is a *composition* of roles + patterns, not a count. Every enemy type telegraphs before it fires.

### 2.3 Player agency & controls (Nova Drift lessons)

Nova Drift dev blog (solo dev, shipped, Steam success) — https://blog.novadrift.io/path-of-exile-influence/ , https://blog.novadrift.io/novadrift-released/ , https://blog.novadrift.io/nova-drift-frequently-asked-questions/

- **Condensed ARPG loop**: 15–25 min runs, ~40 upgrade choices per run, semi-random module pool that becomes more deterministic with unlocks. The fantasy: "build → execute → complete" in one sitting. Replayability replaces campaign length.
- **Make the base loop fun first**: the prototype was fun with *only* basic shooting + movement; everything stacked on top was "more of a good thing." Do not build content until the core 30 seconds feels great.
- **Two-button depth**: core = move + fire; everything else comes from *passive/triggered* abilities (on-hit, on-shield-break, on-speed) rather than new buttons. Movement itself becomes an attack vector (Celestial Lance: flying fast = burning aura; ramming enemies does damage — discovered in playtesting, then built around).
- **Deliberate control identity**: they rejected twin-stick on purpose; the "drift" (momentum, low friction, facing matters) *is* the game's soul and enables unique abilities (head-on ramming, front shields). Friction for new players was accepted because the identity payoff was worth it.
- **Trade-off scaling**: more projectiles = smaller projectiles, less damage, fewer secondary effects — decisions lean toward "player choice" not "optimal output." Avoid multiplicative power spikes; enforce opportunity cost.

**Market context** — https://howtomarketagame.com/2024/09/03/the-ea-success-of-nova-drift/
- "Arcade roguelike" = quick arcade pickup + deep in-run upgrade layer + Easy-Hard-Easy loop. Plain SHMUPs sell poorly *unless* the upgrade/meta layer gives reasons to return. If a game needs a community build-wiki, that's a success signal on Steam.

**Takeaway for ASTRAEA:** the mouse-follow + auto-fire control scheme has no identity. Two viable directions (decision for planning):
- **A. Crisp arcade twin-stick-ish** (mouse aim + click fire, WASD movement, no inertia): maximal readability, lowest friction, classic feel.
- **B. Drift identity** (momentum, facing matters, ramming/triggered abilities): more soul, more friction, more unique. Nova Drift proves B works but it's a bigger design commitment.
Either way: fire should be a *decision* (cooldown/heat/ammo resource, or hold-to-focus), not a metronome.

### 2.4 Game feel / juice (the feedback layer)

Framework — Pichlmair & Johansen, "Designing Game Feel: A Survey" (200+ sources analyzed) — https://researcher.itu.dk/ws/files/91131028/TG3072241.pdf
- Three domains: **physicality** (objects feel cohesive/predictable → tuning), **amplification** (feedback excess → juicing → empowerment + clarity), **support** (actions execute player intent → streamlining, e.g. input buffering, aim assist).
- **Kao et al. large-scale study: medium juice outperforms both extreme juice and zero juice** on player experience, intrinsic motivation, play time, and performance. Too much juice destroys learnability (player can't tell what's mechanically important). Juice must be *adequate to the situation* — scale feedback to event significance.
- Techniques catalogue: screen shake (use eased, semantically-directed shake, not random noise), **hit stop / impact freeze** (pause 2–5 frames on impact; severity-scaled; the most researched impact-feedback phenomenon), flash white on damage, knockback, layered event signification (several effects layered by significance).

Practitioner synthesis — "Secrets of Game Feel" (Andy Neale-style talk) — https://www.youtube.com/watch?v=216_5nu4aVQ
- Vlambeer doctrine: screen shake + micro-freeze on every hit/kill; make damage *unmissable* (flash, knockback, particles, sound all at once).
- **Make stuff big**: bullets as large as the player's face (Nuclear Throne), explosions like mini nukes.
- **Rising pitch on combo chains** (Mario/Peggle idea) — audio pitch as combo feedback.
- **Smart camera**: frame the action, reveal threats (Luftrausers); jut ahead of movement (Hotline Miami).
- **Permanence**: leftover debris/blood/scorch marks make battles feel hard-won (Hotline Miami). In a space game: lingering wreck fields, drifting debris from kills.
- "Double down on whatever your game is about" — if it's about shooting, make the guns kick.

Feel implementation reference (Unity-specific but transferable) — https://feel-docs.moremountains.com/ , https://feel-docs.moremountains.com/screen-shakes
- Define a **shake language**: intensity scale mapped to event significance (player hurt > enemy kill > pickup), and consistent meaning per shake type so players learn cause→effect.
- Shake variants: position, rotation, FOV/zoom punch, view shake (whole rendered frame), post-process shake (bloom/vignette/chromatic aberration intensity spike), UI shake.

**Takeaway for ASTRAEA:** the current feedback (particles + 5 SFX + red flash) is below the medium-juice bar. Needed: hit-stop on kills, severity-scaled directional camera shake, enemy white-flash + knockback before destruction, muzzle kick/recoil, combo pitch-rising SFX, lingering debris, and a defined shake/flash language. Also: *support* juice — the aim/fire system should execute intent perfectly (no random spread that makes misses feel arbitrary).

### 2.5 Scoring, retry loop & flow (the "one more run" engine)

- **Combo multiplier = promise + threat**: keep chaining and points multiply; break it and loss aversion kicks in ("dropping a 3× chain stings more than the points were worth"). Design so high chains create *protect* decisions (play safe to keep the multiplier) vs *greed* decisions (risky pickup). — https://jjunior.net/articles/scoring-that-keeps-you-playing/
- **Combo as variable-ratio schedule**: the run's peak combo is skill-dependent but uncertain until the run ends — that uncertainty is the retention hook (same mechanism as slot machines, but skill-based). — https://ndcswift.github.io/skyloops/why-just-one-more-run-games-are-so-addictive/
- **Working combo implementation** (Neon Starfighter devlog): kill → multiplier +1, window resets (~2 s); window *tightens with waves* (3 s → 2 s → 1.5 s) = natural difficulty curve + visible skill progression; score = base × multiplier (exponential-feeling gains); players fight their own chain, not the waves. — https://dev.to/tanishpaul1106/the-combo-system-that-makes-neon-starfighter-addictive-a-devlog-3pi
- **Near-miss / graze rewards**: paying the player for skimming danger (slow-mo beat, bonus spark) flips danger from avoid to court — "getting paid to be brave." In a shmup context this is the classic *graze* mechanic (Cave games): bullets passing near the hitbox award score/tension. — https://jjunior.net/articles/scoring-that-keeps-you-playing/ , https://crokocat.com/blog/psychology-of-one-more-run/
- **Power-ups as tools, not treats**: hoard them for the densest stretch; a shield spent early is worth less than one held for the mean part of the run. Creates spend/hoard decisions. — https://jjunior.net/articles/scoring-that-keeps-you-playing/
- **One-more-run mechanics**: short loop (intent→action→consequence < 1 s), instant restart with zero loading, personal best always on screen (a permanent near-miss), near-miss deaths ("the gap is real and small — tap a fraction earlier"), escalating resurrect costs as an explicit trade. Flow requires: clear goals, immediate feedback, challenge just above skill (Csikszentmihalyi's 8 dimensions; challenge-skill balance is the axis — too hard = anxiety, too easy = boredom). — https://crokocat.com/blog/psychology-of-one-more-run/ , https://theisegoria.github.io/game-design-dynamics-of-learning/part-3.html
- **Risk-scaled scoring** (Space Invaders original): top-row aliens worth more because harder to hit — always reward risky play with points. — https://www.ongamedesign.net/stealing-game-design-properly-part-2a/

**Takeaway for ASTRAEA:** add (1) combo chain with decaying window that tightens per wave, (2) graze/near-miss scoring (perfect for 3D: bullets/enemies passing close = bonus + slow-mo micro-beat), (3) hoardable defensive resources (shield/dash charges), (4) persistent best score + run stats on death screen, (5) restart in < 1 s. Score should tell a story about *how* the player played (accuracy, grazes, chains), not just how long they survived.

### 2.6 The 3D problem: readability, camera, speed feel

This is ASTRAEA's hardest unique constraint — the genre doctrine above is 2D. What transfers, what doesn't:

- **Visual motion principles from a railed-shooter designer study** — http://www.fdg2013.org/program/papers/paper14_milam_etal.pdf
  - Targeting difficulty rises with target **speed ↑, size ↓, density ↑**; distractors rise with non-target speed/size/density.
  - **Differentiation rule**: targets must be *distinguishable from non-targets by speed and size* — if threats and decorations share motion features, the player can't parse the board. (In ASTRAEA terms: enemy projectiles, enemy ships, and space debris must never look alike.)
- **Camera lag with purpose** — https://nicholas.carlini.com/writing/2020/javascript-space-game-13k.html (13kb JS space shooter devlog, closest technical analog found)
  - Camera follows with exponential lag (~20% per frame toward target) = smoother, more dynamic than rigid follow. (ASTRAEA already does 0.62-lerp — keep the technique, fix the purpose: lag should *reveal*, not just trail.)
  - **Speed feel problem**: in empty space you cannot perceive velocity without a reference frame. Solution: tiled "aether" particles *centered on the camera* (not the ship) — density controls perceived speed. ASTRAEA has star streaks but they're ambient, not velocity-coupled.
  - **Ship rotates slowly, shots always go to the cursor** — decoupling facing from aim avoids 3D disorientation. (Directly applicable: current build conflates pointer-follow movement with aim.)
  - **HUD trackers for off-screen enemies**: project enemy positions to screen space, draw always-on-top markers/arrows for off-screen threats. Essential in 3D where enemies come from behind/above.
- **Boghog's 2D rules that still bind in 3D**: visibility (value contrast, color-coding, depth-sort small-over-large), movement consistency (no inertia unless deliberate), lanes→in 3D: *volumes* of safe space; telegraphing before every dangerous event.

**Takeaway for ASTRAEA:** 3D demands an explicit readability system: (1) color/shape language where enemy fire is instantly distinguishable from environment and from player fire; (2) off-screen threat indicators; (3) velocity-coupled particle field for speed feel; (4) camera that frames action and reveals incoming threats (slight lead-look toward nearest threat); (5) depth-sorting so threats never hide behind decoration. The "hyper-realistic" aesthetic must never compromise these — realism is a *skin* over a readable board (see 2.7).

### 2.7 Hyper-realism: rendering techniques that matter (Three.js)

Current build already uses the right primitives (THREE.Points starfield, MeshStandardMaterial PBR, additive sprites, FogExp2, adaptive DPR). What the research adds:

- **Starfield**: keep THREE.Points (one draw call; instancing is the wrong tool for dots — measured). Upgrades: analytic star-disc fragment shader via `onBeforeCompile` (crisp at any size, no texture), per-star size variance (few big, many small), distance falloff dimming. Real cost is **fill rate/overdraw** from additive glow layers near camera — gate glow layers by distance/quality setting. — https://ef-map.com/blog/threejs-rendering-3d-starfield
- **Bloom**: `EffectComposer` + `UnrealBloomPass` + merged output pass (tone map + sRGB + vignette + dither in one pass). Use `HalfFloatType` render targets so values >1.0 survive the bloom threshold. Fix: set blur sigma = radius/3 (stock sigma=radius gives square halos). — same source
- **Selective bloom**: layers-based two-composer technique (bloom pass renders only emissive objects; merge shader composites) — needed so explosions/engines/projectiles glow without the whole scene washing out. — https://sangillee.com/2025-01-28-selective-bloom-effect/
- **Tone mapping**: `NeutralToneMapping` preserves hue fidelity better than ACES for stylized-realistic looks. — ef-map source
- **Nebula parallax**: multiple BackSide `IcosahedronGeometry` shells with custom ShaderMaterial at different radii, `depthWrite: false`, negative renderOrder — cheap, better than a flat skybox. — ef-map source
- **Procedural planets**: existing approach fine; shader-based surface detail (fbm noise) + atmosphere rim/fresnel sells "hyper-real" more than polygon count. — https://dgreenheck.github.io/threejs-procedural-planets/
- **Helios reference** (Three.js 0.160 space scene, GLSL nebulae/suns/streaks + UnrealBloom + color grade): proof the exact stack ASTRAEA needs exists in the wild. — https://github.com/BradPerbs/Helios
- **Performance doctrine**: measure before optimizing; cap pixel ratio (already done); make expensive layers (glow, bloom, extra star layers) toggleable by quality tier. Bloom chain built lazily, skipped at zero setting.

**Takeaway:** the realistic look is achievable with the current stack + bloom pipeline + shader starfield + selective emissive glow. Realism budget should go to: lighting coherence (one sun direction, consistent shadows/emissive), material quality (PBR with emissive cores on enemies), post (bloom + grade + vignette + subtle chromatic aberration on damage), and motion (velocity particles, camera work). NOT to geometry density.

### 2.8 Audio design

- **Layered SFX**: a good weapon fire = base layer (character) + low/mid punch layer (felt impact) + detail layer (material/mechanical). Current `sfxTone` square-wave blips are single-layer — every important sound should be 2–3 layers. — https://www.routledge.com/rsc/downloads/GAME_AUDIO_FINAL.pdf
- **Chime vs buzzer principle**: success/failure feedback must be instantly legible even in a crowded mix; pleasant = positive, harsh = negative. Contact sounds (hit confirmation) are the classic game instance. — same source
- **Data + Context = Information**: audio's job is to inform the player about game state and draw attention (enemy spawn cues, off-screen threats, shield breaks). Audio cues "give players enough information to inform their choices, but not choose for them." — same source
- **Sound categories**: one-shots (with randomized variation to avoid repetition) vs loops (engine hum, ambience bed). Music: adaptive layers that respond to game state + **stingers** for discrete events (wave start, boss appear, combo milestone), triggered on-beat. — https://www.asoundeffect.com/gameaudioexplained/
- **Mix as attention tool**: balance shifts (duck music under dense action, spotlight a cue) direct the player's focus without a camera change. — routledge source
- Combo feedback: rising pitch per chain step (Peggle/Mario technique, see 2.4). — https://www.youtube.com/watch?v=216_5nu4aVQ

**Takeaway for ASTRAEA:** keep procedural WebAudio (no assets = feature, matches the single-file spirit) but build a proper SFX system: layered synthesis (osc + noise + filter envelope per sound), pitch-varied repeats, distinct channels (weapons / impacts / UI / music bed), stingers on wave/boss/combo events, and a music bed that intensifies with wave pressure (add layers as combo/wave rise). The current 5-function `sfx` object is the right idea at ~30% strength.

---

## 3. Synthesis: the design space for the re-implementation

### 3.1 The candidate core loop (to be decided in planning)

```
WAVE COMPOSITION (roles + patterns, telegraphed)
   → PLAYER AGENCY (aim/fire decision + movement + 1 resource: dash/shield/bomb)
   → FEEDBACK (hit-stop, shake language, flash/knockback, layered SFX, debris)
   → SCORING (combo chain × risk-scaled base + graze bonus)
   → WAVE CLEAR (release beat: score popup, brief calm, upgrade/choice moment?)
   → ESCALATE (next wave: +1 mechanic, tighter combo window, faster sawtooth floor)
   → DEATH (instant restart, best score on screen, run summary = story of play)
```

### 3.2 Pillars (proposed, from findings)

1. **Readable board beats pretty board** — realism is the skin; color/shape/value language governs threats. (2.6, 2.2)
2. **Every enemy is a decision** — roles, telegraphs, kill-fast-vs-ignore consequences. (2.2)
3. **Fire is a choice, not a metronome** — resource/heat/cooldown, accuracy rewarded. (2.1, 2.3)
4. **Medium juice, exact semantics** — feedback scaled to significance; defined shake/flash language. (2.4)
5. **The chain is the game** — combo + graze + personal best = the "one more run" engine. (2.5)
6. **30 seconds of pure fun before anything else** — Nova Drift doctrine: nail base movement+fire feel first, stack systems after. (2.3)
7. **Escalation = new mechanics, not just numbers** — variety per wave feeds curiosity (the genre's oldest retention driver). (2.1)

### 3.3 Open decisions for the planning phase

| # | Decision | Options | Leaning |
|---|---|---|---|
| D1 | Control identity | A: crisp mouse-aim/WASD arcade · B: drift/momentum identity | A for v1 (readability + friction), B as later expansion |
| D2 | Scope of meta | None (pure arcade waves) · light (best score + run stats) · heavy (in-run upgrade choices à la Nova Drift) | light first; upgrade choice at wave milestones is the cheapest depth-per-effort |
| D3 | Enemy roster size | 3 roles min · 5 roles + boss | 3–4 roles + 1 boss every 5 waves |
| D4 | Fire model | Fixed cooldown · heat bar (Threshold-style overheat) · hold-to-charge | heat bar = built-in pacing resource, fits "fire is a choice" |
| D5 | 3D vs 2.5D | Full 3D (current) · 2.5D (3D scenes, constrained plane) | keep 3D but constrain play volume (lane-like), add off-screen indicators |
| D6 | Structure | Single file kept · split modules | single file is a feature for this project; keep but organize in sections |
| D7 | Graze mechanic | Yes (3D proximity scoring + micro slow-mo) · no | yes — it's the natural 3D analog of shmup grazing and cheap to implement |

### 3.4 Source index

1. Reverse Design: Half-Life (difficulty axes) — thegamedesignforum.com/features/rd_hl_1.html
2. Atari Arcade Game Design ch.10 — atariarchives.org/agagd/chapter10.php
3. Stealing Game Design Properly 2a (Space Invaders breakdown) — ongamedesign.net
4. Galaga: When Going Left Isn't Always Right (fake out) — gamedeveloper.com
5. NamCompendium 7: Galaga (tractor beam / risk-reward) — namcompendium.wordpress.com
6. Designing Game Feel: A Survey (Pichlmair & Johansen, PDF) — researcher.itu.dk/ws/files/91131028/TG3072241.pdf
7. Secrets of Game Feel and Juice (talk) — youtube.com/watch?v=216_5nu4aVQ
8. Feel docs (shake language) — feel-docs.moremountains.com
9. Boghog's Bullet Hell Shmup 101 — shmups.wiki
10. Imperishable Lessons: Touhou — paperdino.com
11. Giest118's Guide to Bullet Hell Bosses — shmups.system11.org
12. Nova Drift dev blog (3 posts) — blog.novadrift.io
13. How To Market A Game: Nova Drift EA success — howtomarketagame.com
14. Scoring that keeps you playing (combos/near-miss/power-ups) — jjunior.net
15. Why "Just One More Run" games are addictive — ndcswift.github.io/skyloops
16. Neon Starfighter combo system devlog — dev.to
17. Psychology of the One More Run loop — crokocat.com
18. Flow phenomenology (Csikszentmihalyi in games) — theisegoria.github.io
19. Visual motion in a railed shooter (designer study PDF) — fdg2013.org
20. Yet Another Space Shooter in 13kb JS (camera/aether/HUD trackers) — nicholas.carlini.com
21. Three.js starfield deep-dive (Points, bloom, overdraw) — ef-map.com
22. Selective bloom in Three.js — sangillee.com
23. Procedural planets — dgreenheck.github.io
24. Helios (Three.js space scene reference) — github.com/BradPerbs/Helios
25. Game Audio and Sound Design (Routledge PDF) — routledge.com
26. Game Audio Explained (adaptive music/stingers) — asoundeffect.com