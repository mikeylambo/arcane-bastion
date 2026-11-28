# ARCANE BASTION — Claude Code Build Brief

Read `GDD.md` fully before writing code. It is the spec; this brief is the order of work and the proof required. Build continuously: do not stop for approval between steps.

## 0. Ground Rules

- Build the experience, not the feature list. "Done" means proven in a running build.
- No stubs, fake UI or silent mechanic substitutions. Never report success you haven't verified.
- Small files, typed data, commit after every proven step.
- Old Arcane Overflow code is **not** a reference until you have read and verified it. Port only what the GDD Reuse Map names.
- Michael playtests builds that look nearly finished: the presentation pass happens before you hand anything to him.

## 1. Foundation

1. Create the repo `mikeylambo/arcane-bastion` from @slu/web-shell **v1.3 main** (`mikeylambo/Web-Game-Shell-v1.02`). The game lives in its own repo, built on the shell.
2. Add Three.js; lift the scene setup and orbit camera from the Infinite Dragoon repo and adapt the orbit to a fixed origin.
3. Clone `mikeylambo/arcane-overflow` (branch `claude/game-improvement-ideas-wovzjp`) read-only into `/tmp`. Port, after reading each one: `modifierDefs`, the number formatter, the damage formulas (untangle into a pure `src/sim/damage.ts`), Overflow charge logic, the glyph registry, tonal SFX, CSS tokens, and the golden-master/smoke test pattern.
4. One command, `npm run check`: typecheck + lint + vitest + headless boot (Playwright, zero console errors).
5. Deploy target: Vercel (web). Electron wrapper for Steam; Steamworks access sits behind `src/platform/`.

**Proof:** `npm run check` passes; the deployed URL shows Tiff's procedural stand-in in an empty bubble.

## 2. Architecture

```
src/
  sim/        fixed-step 60 Hz: ThreatSystem, SpellSystem, WardSystem, BubbleSystem, DirectorSystem, damage.ts, rng.ts
  render/     Three.js: scene, camera, instanced enemies, beams, wards, containers, post
  fx/         FX Lab recipes (beam, burst, field, sigil, shatter)
  audio/      shell audio engine + quantized hit-note scheduler + adaptive music
  ui/         HUD, menus, boon draft, Research, Codex (DOM + CSS tokens)
  data/       all tuning (typed)
  meta/       MetaStore, save schema
  platform/   web / electron / steam
  dev/        window.__dev hooks, bot player
```

- The sim never imports render. Events (`hit`, `kill`, `wardFired`, `fracture`…) drive presentation.
- Spatial hash over sphere-shell buckets for nearest-threat queries.
- Pools for threats, beams and motes.
- `window.__dev`: `seed()`, `spawn(family, lat, lon)`, `setAct(n)`, `god()`, `placeWard(type, lat, lon, rot)`, `state()`, `fastForward(sec)`, `screenshot(name)`.

## 3. Data Files

| GDD table | File |
|---|---|
| Spells | `data/spells.ts` |
| Ward types | `data/wards.ts` |
| Enemies | `data/enemies.ts` |
| Wardens | `data/bosses.ts` |
| Acts | `data/acts.ts` |
| Resources | `data/resources.ts` |
| Boons + ported modifiers | `data/boons.ts`, `data/modifiers.ts` |
| Research | `data/research.ts` |
| Feel Bible numbers | `data/feel.ts` |
| Camera | `data/camera.ts` |
| Audio cues | `data/audio.ts` |
| Asset manifest | `assets/manifest.json` |

## 4. Build Order (continuous; each step has a Proof you run yourself)

1. **Foundation:** see §1.
2. **Feel gate: Chain Lightning + wards.** Act 1 sandbox: Glyph Mites, Chain Lightning, Redirect and Fork wards, Stasis, orbit camera. Tune against the Game Feel Bible rows (hop, redirect, Stasis, ward place) until the numbers in `feel.ts` match. Traced-path afterimages are mandatory.
   **Proof:** scripted test places a Fork ward and spawns mites at known lat/lon; the assertions show the beam passes through the ward and kills both targets. Screenshots in and out of Stasis.
3. **First 60 Seconds** exactly as scripted in the GDD (§9), including the ghost-ward prompt.
   **Proof:** the bot follows the prompts and lands the first redirect by t ≤ 35 s; capture a screenshot at each beat.
4. **Core loop end to end:** waves → Insight → boon draft → Sentry Prime → Fracture → Act 2 → … → Fracture Serpent → Results → Research → Retry. All 5 containers and spawn geometries. Integrity, win and loss.
   **Proof:** the bot plays a seeded run to a win (god-assisted) and to a natural loss; the run terminates; scores reconcile.
5. **Depth systems:** all 6 spells, 5 wards (Fold antipodal, Amplifier, Delay), Knowledge load cap, the once-per-ward-per-cast rule, Overflow, the 12 boons, ported modifiers, Research and Lore Pages.
   **Proof:** a unit test for each ward rule; a no-infinite-loop invariant; load never exceeds the cap.
6. **Content:** 8 enemy families, the 5 bosses from the AO ladder, ported from their implementation packets, HP scaling, Codex entries.
   **Proof:** `__dev` spawns each family and boss; screenshots; TTK within ±20% of target in a bot run with a reference network.
7. **Presentation pass:** procedural enemy shaders, containers, FX recipes, bloom/tonemapping, the Fracture cinematic (crack → shatter → 10× zoom-out → reveal), diegetic Integrity ring, telegraph projection on the bubble skin plus edge chevrons, UI in the ported tokens, adaptive music, quantized hit notes, Stasis audio. Integrate Tiff via the manifest (Meshy GLB if present, else the procedural stand-in styled to the palette).
   **Proof:** screenshots of every scene, every boss, every Fracture frame (crack/shatter/mid-zoom/reveal); HUD area measured ≤ 12%.
8. **Polish to shelf quality:** accessibility options, remapping, settings, pause and edge cases, save migration, Electron build, perf.
   **Proof:** §5 passes completely.

## 5. Runnable Verification

- Headless boot with zero errors.
- Bot playthroughs: a seeded win and a natural loss; 10 random-seed runs with zero errors.
- Screenshots at every scene and key state → `/verification/screens/`.
- Invariants: load ≤ cap; formations ≤ 24; Integrity in [0,100]; threats stay inside the container bounds; each run terminates; saves round-trip; the same seed + inputs → an identical golden-master hash (port the Arcane Overflow golden-master).
- Perf sampling at peak (Act 5, 400 bodies / 24 formations, Overflow active): report p50/p95 frame time against 16.6 ms, plus a Steam Deck profile run (1280×800, a throttled-GPU preset) against 25 ms.

## 6. Assets

Follow GDD §13. Enemies, containers, wards and UI are **procedural final**. Tiff loads through `assets/manifest.json`; a missing GLB falls back to the procedural stand-in with no code change. Generate `ASSET_DELIVERY.md` covering Tiff: the concept prompt (built from the Arcane Overflow `Character Look Sheets.pdf` and the existing Tiff PNGs as the on-model source of truth and the palette #a35cff/#ffd166/#57ff91, green cube in the left palm, an empty palm on the model), Meshy image-to-3D settings, the auto-rig, the 9 animation clips, Blender cleanup steps (decimate ≤ 25k, separate the cube), and the GLB export spec. If the Meshy MCP is connected, generate Tiff directly.

## 7. Audio

Full engine to spec. Synthesized placeholders sit behind the manifest for anything not ported. Generate `AUDIO_DELIVERY.md`: 5 act themes (stems: pad/pulse/arp/drums), the Stasis choir pad, the Fracture swell, boss layers, the crackle set, ward chimes (5 pitches), and Tiff voice slots (run start, Fracture ×4, boss intros, Overflow, win/loss, Stasis) defined in `data/voice.ts` with empty text; **Michael writes every line** — never invent dialogue. Subtitles show nothing until the lines are filled. Boss names come from `data/bosses.ts` display names only, so renaming them needs no code change.

## 8. When to Stop and Ask

Only for a player-facing spec contradiction or a performance target you cannot meet. Everything else: log it in `DECISIONS.md` and continue. Tuning changes go in `TUNING_LOG.md`.

## 9. Final Report

Deployed URL and commit; `check` results; screenshots of every scene, Warden and Fracture; perf numbers; Definition of Done status line by line; each Definition of Great test with evidence (or a playtest plan where it needs a human); links to DECISIONS and TUNING_LOG; and an honest list of shortfalls.
