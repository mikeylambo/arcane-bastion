# ARCANE BASTION — Game Design Document

**Version** 1.0 · **Status** Production-Ready (v1 slice → full run) · **Date** 2026-11-28
**Platform** Web (desktop browsers) + Steam (Electron) · **Foundation** @slu/web-shell v1.3 + Three.js
**Successor to** Arcane Overflow (repo `mikeylambo/arcane-overflow`, branch `claude/game-improvement-ideas-wovzjp`, v0.14.1)

---

## 1. Executive Summary

**Pitch:** A 3D arcane defense game where Tiff, suspended in a stasis bubble, routes her spells through wards on the bubble's surface to hold the center, while each act fractures the arena and reveals it was a tiny cell inside something vastly larger.

**Player fantasy:** *I am the still point. I don't run, I conduct. Lightning leaves my hand, hits my ward, forks behind me, folds through the sphere and kills the thing descending from above. I built that.*

**The game is about:**
1. **Routing:** spatial spell geometry authored through surface wards.
2. **Holding:** Knowledge load caps what Tiff can sustain at once, so every ward and spell is a choice.
3. **Revealing:** the scale escalates; every act break zooms out to a bigger container.

**Most of the time the player is** watching their ward network fire in real time, then dropping into Stasis to re-route as new threats break the pattern.

| Target | Value |
|---|---|
| Session | 20-min run, 5 acts (~4 min each) |
| Players | 1 |
| Perspective | 3rd-person orbit camera around a fixed center |
| Audience | Fans of Survivors, tower defense and puzzle-builders who want authorship over automation |
| Complexity | Medium: 3 verbs, deep combinatorics |
| Input | KBM primary, full gamepad parity |

## 2. Pillars & Anti-Pillars

| Pillar | Meaning | Player consequence | Rejects |
|---|---|---|---|
| **Conductor, not caster** | Power = what you can hold at once | Every ward and spell costs Knowledge load; upgrades raise capacity *and* depth | Unbounded passive stacking; "take every upgrade" |
| **The world traverses Tiff** | Tiff never moves; scale grows outward | Progression is felt as arena expansion and zoom-out reveals | Player locomotion; map exploration |
| **Readable geometry** | You can always see why a spell went where it went | Beams persist briefly as traced paths; threats telegraph on the bubble skin | Particle soup; off-screen deaths |

**Anti-pillars:** never unreadable density: bodies can number in the hundreds, but they arrive as ≤ 24 readable formations (see Density); never die to something with no telegraph; never require dodging or twitch aim; never cover the arena with UI (HUD ≤ 12% of screen area).

## 3. Reference DNA

| Reference | Take | Do not take |
|---|---|---|
| Vampire Survivors | Auto-fire baseline, run-length rhythm, upgrade drafts | Density, passive-only play, 2D plane |
| Defend-the-core tower defense | Fixed center, threat waves, placement as the verb | Static lanes, grid maps |
| Outer Wilds / Powers of Ten | Scale reveal as emotional payoff | Exploration |
| inFAMOUS (Kessler's lightning) | Chain-lightning feel, crackle and snap | Traversal |
| Arcane Overflow (own) | Modifiers, boss concepts, Knowledge, number formatting, Tiff's palette and cube | Canvas 2D renderer, sprites, dodging |

Weighting: Survivors 20%, Tower Defense 25%, Arcane Overflow 25%, original 30%.

## 4. Core Loop

**Moment (5–30s):** threats telegraph on the bubble skin → spells auto-fire from Tiff → route through wards → kills drop Insight motes (auto-collected) → a threat breaks the pattern → **Stasis** → re-place/rotate wards → release → network fires.

**Act loop (~4 min):** waves escalate → mid-act boon draft (pick 1 of 3) → act boss → **Fracture** (bubble cracks, camera zooms out 10×, new container revealed) → next act's geometry unlocks.

**Run loop (20 min):** 5 acts: Ring → Bands → Sphere → Lattice → Archive. Win = defeat Act 5's Fracture Serpent. Loss = bubble integrity hits 0. Results → Research (permanent).

**Session loop:** Research unlocks new spells, ward types and starting Knowledge; each run reveals more of the Archive's fiction.

## 5. Rules

- **Win:** defeat the Act 5 boss (the Fracture Serpent).
- **Loss:** Bubble Integrity 0 → shatter → results.
- **Integrity:** 100 at run start; threats that reach the bubble deal contact damage, then dissolve. Regen: +2/s while no threat is within 3 u. A full refill happens at each Fracture.
- **Scoring:** Insight earned (run currency → boons), Lore Pages (meta → Research), score = Σ kill value × act multiplier (1, 1.5, 2.5, 4, 6) + 5,000 per act cleared + Integrity% × 50 at win.

## 6. Verbs & Controls

| Verb | KBM | Pad | Function | Commitment | Key interaction |
|---|---|---|---|---|---|
| Orbit | RMB drag / WASD | Right stick | Rotate camera around Tiff | None | Auto-assist nudges toward the top threat when idle > 2 s |
| Stasis | Hold Space | Hold LT | Time ×0.1, free cursor on bubble surface | Drains 6 Knowledge/s while held | Placing or rotating wards is only possible in Stasis |
| Place / Move Ward | LMB on bubble surface | RT on aimed point | Put the selected ward type at a surface point | Costs its load | Drag to move; snaps to 15° lat/long grid (toggle snapping with Ctrl / LB) |
| Rotate Ward | Mouse wheel / Q,E | Bumpers | Rotate ward output direction in 30° steps | None | Preview line shows the resulting path |
| Recall Ward | RMB tap in Stasis | Y | Remove ward, refund its load | None | — |
| Select Ward Type | 1–5 | D-pad | Cycle the ward palette | None | — |
| Overflow | F | RB+LB | Fire all equipped spells at ×4 through the network for 3 s | Needs a full Overflow bar | Ported Overflow charge logic |
| Pause | Esc | Start | Pause menu | — | — |

**Input philosophy:** buffer 8 frames (133 ms) for Stasis enter/exit; Stasis can be toggle or hold (accessibility); fully remappable; stick deadzone 0.15 radial; inputs during a Fracture are ignored except Pause; focus loss → auto-pause; gamepad disconnect → pause plus a prompt.

## 7. Movement Spec

Tiff does not move. **Camera movement is the movement:**
- Orbit speed 180°/s (stick), mouse 0.25°/px; accel 0→max in 6 f (100 ms), decel 8 f (133 ms).
- Pitch is clamped ±80° in acts 1–2, ±89° from act 3 on.
- Distance: 9 u (act 1) → 14 u (act 3) → 22 u (act 5), eased over 90 f at each Fracture.
- Feels like: a planetarium dome on a smooth gimbal. **Must not feel like:** a floaty free-cam or nausea.

## 8. Game Feel Bible

| Action | Fantasy | Startup | Active | Impact | Recovery | Success | Failure | Never |
|---|---|---|---|---|---|---|---|---|
| **Chain Lightning hop** | Lightning obeys me | 0 f (auto) | Beam travels 40 u/frame-equivalent (instant per hop, 3 f visual draw) | Hitstop 2 f on target; white core + #ffd166 halo; crackle SFX pitched up per hop (+1 semitone); camera micro-shake 0.05 u on 4+ hop chains | Beam afterimage persists 18 f (300 ms) as a traced path | "I can see the shape I made" | Fizzle spark at max range with a dry tick SFX | Muddy, invisible or random |
| **Ward redirect** | My geometry bends magic | — | Beam enters ward → ward rune flares 4 f | Ward ring pulses #57ff91, chime pitched by ward type | Ward glow decays over 12 f | The path visibly kinks | — | Teleport-like (no visible bend) |
| **Enter Stasis** | Time kneels | 4 f ease | Global time to 0.1 over 8 f; desaturate 60% except threats + wards; low-pass master audio to 800 Hz; heartbeat tick | — | Exit: 6 f snap back, a whoosh pitched up | Calm, total control | — | Laggy or jarring |
| **Ward place** | Inscribing law | 0 f | Rune draws on over 10 f | Soft impact thud, sigil ring ripple across the bubble surface | — | Satisfying stamp | Invalid spot: red outline + low buzz | Fiddly placement |
| **Overflow** | I am the storm | 12 f windup (Tiff raises cube, music filter sweep) | 3 s | Hitstop 6 f on activation, screen-wide flash 3 f (≤ 30% opacity), bass drop | 30 f afterglow | Arena erupts along *my* routes | — | A screen-clearing nuke that ignores routing |
| **Fracture** | The world was a lie | Bubble cracks over 45 f, glass SFX | Shatter, then camera pulls back 10× over 120 f (2 s) with a slow-mo ×0.25 | Brass + choir swell; the reveal of the new container | Control returns 30 f after the zoom settles | Chills | — | Skippable on the first view (skippable after the first run) |
| **Integrity hit** | My shield cracks | — | — | Crack decal at the impact point, red radial vignette 10 f, glass tick SFX, pad rumble 0.4/80 ms | — | — | Clear direction of the hit | Ambiguous source |

## 9. First 60 Seconds

| t | On screen | Input | Feedback | Teach |
|---|---|---|---|---|
| 0–3 s | Black → a single violet mote → Tiff resolves in a tiny bubble (radius 2 u) in an infinite dark study-room void | none | Ambient hum, the cube's green glow | Mood |
| 3–8 s | 3 Glyph Mites drift in on the horizon ring, telegraph marks glow on the bubble skin | Orbit (prompt glyph only) | Camera follows the stick | Look around |
| 8–15 s | Tiff auto-casts Chain Lightning; it hits 1 mite, hops to the 2nd, misses the 3rd (out of range) | — | Kill pops; Insight motes fly in | Spells are automatic |
| 15–25 s | 4th mite approaches from behind. Prompt: hold Stasis | Hold Space | Time kneels; one **Fork ward** is ghosted at the ideal spot | Stasis |
| 25–35 s | Player places the ward and releases | LMB, release | Lightning hits the ward, forks behind Tiff, kills both | **Routing** (core verb lands) |
| 35–60 s | A wave of 8 mites from 3 directions; one more ward granted | Free | First combo chain ≥ 5 hops → "CHAIN ×5" flourish | Mastery hint; no text beyond prompt glyphs |

## 10. UX Flow & HUD

**Flow:** Boot (logo 2 s) → Title (Tiff in bubble, orbiting slowly) → Run / Research / Codex / Settings → Loadout (2 spells + 3 ward types) → Run → Boon draft (in Stasis, overlaid) → Fracture → … → Results → Research / Retry / Title.

**Edge cases:** pause freezes the sim, including Fracture; focus loss → pause; quit mid-run → confirm and forfeit (no mid-run save in v1); failed asset load → procedural fallback plus a console warning, never a crash.

**HUD (≤ 12% screen):**

| Element | Location | Priority |
|---|---|---|
| Integrity ring | Around the bubble itself (diegetic) | 1 |
| Threat telegraphs | Projected on the bubble skin plus edge-of-screen chevrons | 1 |
| Knowledge load bar (used/cap) | Bottom center, slim | 2 |
| Ward palette (5 slots, load cost each) | Bottom center under the bar, Stasis only | 2 |
| Overflow bar | Wraps the Knowledge bar | 3 |
| Act / wave / timer | Top center, small | 4 |
| Insight + score | Top right | 5 |

UI style: thin gold (#ffd166) linework on translucent violet glass, Cinzel-style display headings plus Inter body text. Reuse the Arcane Overflow CSS token system.

## 11. Presentation Direction

**Visual thesis:** *A luminous scholar suspended in the dark, surrounded by geometry that is alive.* Everything except Tiff is light, line and glass: arcane constructs made of rings, polyhedra and glyphs, emissive against near-black. Bloom-heavy but disciplined: violet = arena/hostile structure, gold = Tiff's magic, green = wards/control, red-magenta (#ff3d7f) = danger telegraphs only.

**Tiff:** a Meshy 3D model, toon-shaded with a rim light, ~1.6 u tall, floating cross-legged → standing as the acts progress (her posture escalates). The green cube orbits her raised palm and is its own mesh. **Required animations:** idle float, cast (×2 variants), Stasis channel, hit flinch, Overflow, Fracture (look up in awe), death (shatter-dissolve), victory.

**Enemies:** fully procedural meshes (instanced) with a shared emissive glyph shader; silhouettes are distinct by family (see Content Matrix).

**Arena containers per act:** Ring (flat study floor disc), Bands (stacked orrery rings), Sphere (geodesic glass), Lattice (cubic crystal grid), Archive (infinite shelves of spheres, each a "Tiff" experiment).

**Rendering:** Three.js, ACES tonemapping, UnrealBloom (threshold 0.8), FXAA, instanced meshes, one shader per enemy family. Anti-targets: realistic PBR, brown, noise grain, full-screen flashes over 30% opacity.

**VFX families (FX Lab recipes):** beam (Chain Lightning, Arc Lance), burst (Nova), field (Time Slow, Gravity Well), sigil (wards), shatter (Fracture, death).

**Audio thesis:** *The orchestra is the network.* Each spell hit is a note quantized to a 1/16 grid at the act BPM, so a good route literally plays a phrase. Music is adaptive and layered per act; Stasis applies a low-pass and swaps to a choir pad. Reuse the Arcane Overflow SFX set where tonal (chimes, glass); new crackle and choir layers.

| Cue | Trigger | Layers |
|---|---|---|
| Act theme | Act start | Pad + pulse; +arp at wave 3; +drums at the boss |
| Stasis | Hold | Choir pad, low-pass 800 Hz |
| Boss | Boss spawn | Full band |
| Fracture | Act end | Brass/choir swell, silence, new key |

Mix: SFX −6 dB under music in Stasis; danger telegraphs always duck music 3 dB.

## 12. Foundation & Reuse Map

| System | Source | Path / repo | Notes |
|---|---|---|---|
| Runtime loop, input, pools, save, audio engine, dev panel, bot tests, scenes | **Fork** @slu/web-shell v1.3 (main) | `mikeylambo/Web-Game-Shell-v1.02` | New repo `mikeylambo/arcane-bastion` built *on* the shell, not inside it |
| Look Kit (bloom, shaders, tuning panel), game-feel kit | Reuse as-is | shell v1.3 | |
| 3D orbit camera, Three.js scene setup | Reuse | Infinite Dragoon repo | Adapt orbit to a fixed center |
| Modifier definitions (Mana Storm, Gravity Bloom, Line Exam, Geometric Proof…) | Port data | arcane-overflow `modifierDefs` | Translate: Line Exam → lane-bands, Gravity Bloom → wells, Geometric Proof → container shapes |
| Number formatter (exponential) | Port as-is | arcane-overflow | |
| Damage formulas / per-spell multipliers | Port, untangle globals | arcane-overflow `hitEnemy` | Into a pure `damage.ts` |
| Overflow charge logic | Port as-is | arcane-overflow | |
| Boss ladder + bestiary | Port designs | AO boss packets (Sentry Prime, Compounder, Arcane Examiner, Geometry Warden, Fracture Serpent) + enemy families | See the Enemies/Bosses modules |
| Glyph registry | Port data | arcane-overflow | Becomes ward rune visuals |
| SFX (tonal) | Reuse | arcane-overflow `/audio` | |
| CSS token/UI system | Port | arcane-overflow | |
| Golden-master + smoke tests pattern | Port | arcane-overflow `/tests` | Deterministic replay |
| Chain lightning, enemies, wards, arena, Fracture | **New** | — | 3D game layer |

Verify every ported module against the actual code; do not trust prior reports of it.

## 13. Asset Pipeline

| Class | Source | Cleanup | Export spec | Placeholder |
|---|---|---|---|---|
| Tiff | **Source of truth: `reference/tiff_sheet.png` + Arcane Overflow `Character Look Sheets.pdf` + existing base/cloak/cube PNGs** → GPT 3/4-view turnaround (empty palm, no baked glow) → → Meshy image-to-3D → Meshy auto-rig (humanoid) + animation library | Blender: decimate, separate the cube to its own object, fix palm, toon material slots | GLB, Y-up, 1 u = 1 m, ≤ 25k tris, 2048² albedo, humanoid rig, names `tiff_*` | Procedural capsule + cloak cone + cube, same palette |
| Green cube | Procedural | — | — | Final procedural |
| Enemies | Procedural (geometry + shader); the old enemy concept sheets (Type A) serve as style/silhouette/color reference only | — | Instanced, ≤ 500 tris each | Final procedural |
| Arena containers | Procedural | — | — | Final procedural |
| Ward runes | Glyph registry → SVG → texture | — | 512² atlas | Final |
| UI | CSS tokens + SVG | — | — | Final |
| Key art / Steam capsule | Meshy Tiff render + Blender comp | — | Steam specs | Later |

**Swap contract:** `assets/manifest.json` maps keys (`tiff.model`, `tiff.anim.idle`…) → files. A missing file → procedural stand-in, with no code change.

## 14. Content Matrix

| Item | Mesh | Anim | FX | Audio | UI |
|---|---|---|---|---|---|
| Tiff | Meshy | 9 clips | aura, cast | voice grunts (ElevenLabs, 6) | portrait |
| Tiff voice | — | — | — | 4 Fracture lines + 3 barks (after art approval) | subtitles |
| 8 enemy families | proc | shader-driven | spawn, death | 2 each | codex |
| 5 bosses | proc | shader/phase | telegraph, phase, death | 4 each | bar, codex |
| 6 spells | — | — | 1 recipe each | 3 each | icon |
| 5 ward types | proc | pulse | flare | chime | icon |
| 5 containers | proc | Fracture | shatter | theme | — |
| 12 boons | — | — | — | — | card |
| 6 modifiers (ported) | — | — | where visible | — | card |

## 15. Tech & Source of Truth

TypeScript, Vite, Three.js r16x, the shell's fixed-step sim at 60 Hz independent of render, a custom spatial hash (no physics engine; sphere-vs-point math). **Units:** 1 world unit (u) = 1 m; Tiff at the origin; bubble radius 2 u (act 1) → 3.5 u (act 5). Persistence: localStorage via the shell save module (Steam: file). Seeded RNG for determinism.

| Data | Owner |
|---|---|
| Threat state | `ThreatSystem` |
| Wards + Knowledge load | `WardSystem` |
| Spell casts/beams | `SpellSystem` |
| Integrity | `BubbleSystem` |
| Act/wave/Fracture | `DirectorSystem` |
| Meta (Research, Lore) | `MetaStore` |

All tuning lives in `src/data/*.ts`; numbers are provisional unless marked LOCKED.
**Perf:** 60 fps at 1080p on a 2019 MacBook Pro; **Steam Deck target:** 1280×800, ≥ 40 fps at Act 5 peak density, UI legible at 7", full gamepad + on-screen glyphs, Electron/Proton-friendly (no native modules). Also (Intel iGPU/5500M) and a GTX 1080; frame ≤ 16.6 ms; first load ≤ 4 s with a ≤ 15 MB bundle; memory ≤ 400 MB.

## 16. Definition of Done

- **Gameplay:** 5 acts, 6 spells, 5 wards, 8 families, 5 bosses, boons, Research; a full run is winnable and losable.
- **Content:** everything in the Content Matrix is present (procedural final or Meshy).
- **Presentation:** Tiff model in the game, all VFX recipes, adaptive music, Fracture sequence ×4 + the final reveal.
- **UX:** every flow and edge case, remapping, settings, Codex.
- **Stability:** zero console errors over 10 bot runs; perf targets met.
- **Release:** Web deploy (Vercel) plus an Electron Steam build that boots.

## 17. Definition of Great

1. A new player executes a deliberate ward redirect within the first 60 seconds without reading text.
2. In a playtest, the player says "wait, whoa" (or equivalent) at the first Fracture.
3. 80% of deaths are attributed by the player to a visible threat ("I saw it, I mis-routed").
4. Two players' end-of-act ward networks look visibly different for the same seed.
5. The player chooses to start another run within 30 seconds of the results screen.

## 18. Autonomous Decision Rules

Preserve pillars → fantasy → readability → responsiveness. Choose the simplest solution that serves the experience. Never add mechanics, currencies, screens or systems to fill gaps. Never remove intentional friction (the Knowledge load, the Stasis drain). Never change LOCKED values without logging why. If a choice is reversible and minor, choose and continue; log meaningful assumptions in DECISIONS.md.

## 19. Open Questions

| Question | Importance | Lean | Blocks? |
|---|---|---|---|
| Tiff's lines (run start, Fracture ×4, boss intros, Overflow, win/loss) | Low | **Michael writes all of Tiff's lines**; slots are defined, no placeholder text is shipped | No |
| Steam Deck verification on hardware | Med | Build to Deck spec now (1280×800, gamepad, 40 fps floor); verify on a borrowed/streamed Deck before release | No |

---

# Modules

## Resources

| Resource | Range | Generated by | Spent on | Lost by | Regen | Decision |
|---|---|---|---|---|---|---|
| **Knowledge (load cap)** | Cap 10 → 30 (Research + boons) | — | Each active spell 2–4, each ward 1–3 | — | Load is a cap, not a pool | What network can I sustain? |
| **Knowledge (Stasis reserve)** | 0–100 | +8/s outside Stasis | 6/s in Stasis | — | — | How long can I plan? |
| **Insight** | 0–∞ (run) | Kills | Boon drafts (cost 100, ×1.6 each) | Run end | — | When to draft |
| **Overflow** | 0–100 | +1 per hop | Overflow | — | — | When to unleash |
| **Integrity** | 0–100 | +2/s safe, refill at Fracture | — | Contact | — | Risk tolerance |
| **Lore Pages** | meta | Act clears, Wardens | Research | — | — | Long-term build |

## Spells (auto-cast from Tiff; equip 2 at start, up to 4 via boons)

| Spell | Load | Cooldown | Behavior | Ward interaction |
|---|---|---|---|---|
| **Chain Lightning** (LOCKED starter) | 2 | 45 f (750 ms) | Nearest threat, then 4 hops, 6 u hop range, 12 dmg ×0.9/hop | Enters a ward → follows its rule, then continues hopping |
| Arc Lance | 3 | 90 f | Piercing beam, 30 dmg | Redirected beams keep their pierce |
| Nova Bloom | 3 | 120 f | Radial burst 4 u from the impact point | A ward spawns the burst *at the ward* |
| Time Slow | 2 | field | 25% slow in a 3 u radius cone | A ward projects the field along its direction |
| Gravity Well (ported from Gravity Bloom) | 3 | 300 f | Pulls threats to a point for 2 s | A ward places the well at the ward's output +5 u |
| Echo | 4 | — | Repeats the last spell 30 f later from the ward it passed through | Turns wards into turrets |

## Ward Types (placed on the bubble surface)

| Ward | Load | Rule |
|---|---|---|
| **Redirect** (starter) | 1 | Output = ward direction |
| **Fork** (starter) | 2 | Splits into 2 at ±35°, each at 70% |
| **Fold** | 3 | Exits from the antipodal point on the bubble |
| **Amplifier** | 2 | +50% damage, −1 hop |
| **Delay** | 1 | Holds the spell 30 f, then releases (timing) |

Rule: a spell passes through a given ward at most once per cast (no infinite loops); a ward only has an effect on its output side.

## Enemies (procedural, ported from the Arcane Overflow bestiary; each teaches one lesson)

| Family | AO source | 3D form | HP (act 1) | Speed u/s | Behavior | Lesson |
|---|---|---|---|---|---|---|
| XP Nibbler | XP Nibbler | Small glyph mote, flock bodies | 10 | 1.2 | Flocks straight in; snatches Insight motes in flight | Basic routing |
| Gold Gobbler | Gold Gobbler | Gilded orb | 30 | 0.9 | Eats Insight motes and grows; drops stored value ×1.2 on death | Prioritize targets |
| Rift Rat | Rift Rat | Splintered shard | 20 | 1.8 | Blinks 3 u closer every 90 f | Lead your routes |
| Watcher | Watcher | Eye-ring | 40 | 0.5 orbit | Orbits at 6 u, pulses a beam at a ward (disables it 3 s) | Protect your network |
| Sentry | Sentry family | Faceted turret-node | 50 | 0.6 | Parks at 5 u and fires slow projectiles at the bubble | Kill the fixed points |
| Accrual | Accruals | Gold crawler orb | 25 | 1.0 | Seeks dropped Insight, grows, drops 100% stored value + bonus | Greed management |
| Null | Null family | Dark sphere | 20 | 1.5 | Absorbs the first beam unless amplified | Amplifier use |
| Fracture | Fracture family | Cracked polyhedron | 35 | 0.8 | From the poles only (acts 3+); splits into 3 shards on death | Read up/down |

The AO concept sheets are the silhouette and color reference for each family. Keep each family's AO color identity (e.g. Accruals = gold/orange).

## Bosses (the Arcane Overflow boss ladder, translated to 3D)

| Act | Boss | AO test → Bastion test | Mechanic | TTK | Telegraph |
|---|---|---|---|---|---|
| 1 | **Sentry Prime** | Aims → routing discipline | Orbits the bubble; 4 sentry nodes shield it and must be broken by routed hops before its core is exposed; aimed volleys | 45 s | Volley lines draw 60 f ahead |
| 2 | **The Compounder** | Competes → greed/field value | Full-sphere economy fight: it and its Accruals eat Insight motes for Compound Stacks (max 5); a Compound Burst ring has safe gaps you open with wards; drops stored value on defeat | 60 s | Burst ring gaps shown 90 f ahead |
| 3 | **Arcane Examiner** | Tests → build awareness | Sets exam rounds that disable one spell or ward type for 15 s ("answer without Fork"); grades the round and grants Insight on pass | 75 s | Next exam card shown 120 f ahead |
| 4 | **Geometry Warden** | Draws → spatial reading | Inscribes shapes (lines, polygons, sigils) on the sphere that block or reflect beams; wards must route around its geometry | 80 s | Shapes draw over 90 f |
| 5 | **Fracture Serpent** | Breaks → instability | Coils through the nested spheres, cracking the container (feeds the final Fracture reveal); 3 phases; late-run pressure from every axis | 120 s | Coil path ghosts 90 f |

Port each boss's existing AO implementation packet (Sentry Prime, Compounder, Examiner, Boss 5 notes) as the design source; adapt the attacks to 3D, keep the names and tests.

### Density (formations, not fewer enemies)

Threats arrive as **formations**: flocks of Glyph Mites, orbiting rings, pole columns. Each formation has **one telegraph** on the bubble skin and moves as one shape. The player reads formations, while lightning shreds the individual bodies inside them, which is where the bullet-heaven catharsis comes from.

| Act | Bodies on screen (peak) | Formations (peak, LOCKED cap 24) |
|---|---|---|
| 1 Ring | 40 | 6 |
| 2 Bands | 100 | 10 |
| 3 Sphere | 180 | 14 |
| 4 Lattice | 280 | 18 |
| 5 Archive | 400 | 24 |

Overflow in Act 5 should look like a storm tearing through a murmuration. Bodies are GPU-instanced; dead bodies burst into Insight motes.

## Camera

Default orbit at the act distance, aimed at Tiff. Priority: Fracture cinematic > boss intro (2 s) > player input > danger assist (if idle > 2 s and a threat within 4 u is off-screen, ease 40% toward it over 30 f). Stasis: free orbit while time is slowed.

## Levels (Acts)

| Act | Container | Spawn geometry | Bubble r | New |
|---|---|---|---|---|
| 1 Ring | Floor disc | Horizon ring only (±10°) | 2 u | Redirect, Fork |
| 2 Bands | Orrery rings | 3 elevation bands (−30°, 0°, +30°) | 2.5 u | Fold |
| 3 Sphere | Geodesic glass | Full sphere, poles open | 3 u | Descender |
| 4 Lattice | Crystal grid | Spawns at grid nodes (readable clusters) | 3.25 u | Amplifier, Delay |
| 5 Archive | Infinite shelves | Full sphere, all axes | 3.5 u | Fracture Serpent |

## Progression & Economy

**In run:** boon drafts (12 boons: +load cap, +hop, spell unlocks, ward upgrades such as Fork→Trifork, plus the ported modifiers as run-shaping picks).
**Permanent (Research, Lore Pages):** starting Knowledge cap (+2 ×5), unlock spells (Arc Lance, Nova, Time Slow, Gravity Well, Echo), unlock wards, +1 starting ward slot, Codex lore.
**Fiction:** every Fracture shows a Lore Page: Tiff's own research notes, revealing that she started the experiment and is a specimen in a larger archive.

## Onboarding

Act 1 teaches routing (First 60) → the first boon draft teaches load (a card shows its load cost) → the Sentry Prime teaches deliberate routing → Act 2 introduces elevation → Act 3 introduces the poles, with the camera assist highlighted once.

## Accessibility

Full remap; Stasis hold/toggle; colorblind mode (telegraphs add shape patterns); shake/flash/bloom sliders; text scale 80–150%; camera assist strength 0–100%; "Gentle" mode (Integrity regen ×2).

## Save & Persistence

Meta saves on results and on Research purchase; versioned schema with migration; on corruption → back up the file and reset with a notice.

## Scope Tiers

- **Must:** everything in the Definition of Done.
- **Should:** Steam achievements (port the Arcane Overflow achievement draft), daily seed.
- **Nice:** alternate bubble shapes (cube, prism) as loadout relics; endless Archive mode.
