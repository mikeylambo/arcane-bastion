# DECISIONS — Arcane Bastion

| # | Date | Decision | Why |
|---|---|---|---|
| 1 | 2026-11-28 | Pivot Arcane Overflow → Arcane Bastion; new repo, not a port | 2D Canvas engine can't carry 3D; genre saturation; art blocker |
| 2 | 2026-11-28 | Art: Meshy 3D Tiff + fully procedural enemies/arena/FX | Removes the sprite/vector pipeline that blocked Arcane Overflow; one authored character only |
| 3 | 2026-11-28 | Routing happens in a Stasis beat (time ×0.1, drains Knowledge) | Real-time 3D placement + 360° threats overloads players; Stasis is on-fiction |
| 4 | 2026-11-28 | Wards live on the bubble surface (2D manifold), not free 3D | Readable placement, no spline authoring |
| 5 | 2026-11-28 | Knowledge = concurrent load cap + Stasis reserve | The "conductor" thesis; differentiates from Survivors' stacking |
| 6 | 2026-11-28 | Phase ladder Ring → Bands → Sphere → Lattice → Archive | Teaches 3D readability progressively; the Fracture is the act break |
| 7 | 2026-11-28 | Platform: Web + Steam, 20-min 5-act runs, KBM + pad | Fits the shell, Steam continuity |
| 8 | 2026-11-28 | Fiction: Scholar's experiment; Tiff is a specimen in a larger Archive | Ties Knowledge and the Fracture reveals together |
| 9 | 2026-11-28 | Density via formations: up to 400 bodies, ≤ 24 formations (LOCKED cap) | Keeps the bullet-heaven catharsis while reading stays at the formation level |
| 10 | 2026-11-28 | Port only: modifierDefs, number formatter, damage formulas, Overflow logic, glyph registry, tonal SFX, CSS tokens, test harness | Verified engine-agnostic; everything else assumes 2D |
| 11 | 2026-11-28 | Title locked: Arcane Bastion | Michael |
| 12 | 2026-11-28 | Tiff speaks once her 3D art is approved | Michael |
| 13 | 2026-11-28 | Target Steam Deck (no dev unit yet; verify before release) | Michael |
| 14 | 2026-11-28 | Old look sheets = Tiff source of truth + enemy style reference | Keeps Tiff on-model in 3D |
| 15 | 2026-11-28 | Enemies and bosses come from the Arcane Overflow bestiary and boss ladder (Sentry Prime → Compounder → Arcane Examiner → Geometry Warden → Fracture Serpent) | Michael: keep the AO designs for enemy context |
| 16 | 2026-11-28 | Michael writes all of Tiff's lines | Michael |
| 17 | 2026-11-29 | Shell vendored as `vendor/slu-web-shell` (v1.3.0 dist, `file:` dep) | Private GitHub dep can't install on Vercel without a token; the dist is committed upstream anyway |
| 18 | 2026-11-29 | Orbit camera written fresh, not lifted | The Infinite Dragoon repo is Godot; it has no Three.js camera |
| 19 | 2026-11-29 | Ward output tilts 40° outward from the tangent plane | A pure tangent output can never aim at threats straight outside the ward; rotation now sweeps a cone of sky |
| 20 | 2026-11-29 | Casts are network-first: each cast enters the next live ward (round-robin); direct fire only with no live ward or for threats within 1.2 u of the skin | Wards were ignored whenever an add was nearer; this makes routing the verb and keeps self-defence readable |
| 21 | 2026-11-29 | Wards also catch a chain hop when no threat is in reach (no hop cost) | Lets lightning re-enter the network ("forks behind me, folds through") |
| 22 | 2026-11-29 | Overflow = ×4 fire rate for 3 s, all cooldowns reset | "×4 through the network" read as rate; a damage multiplier would ignore routing |
| 23 | 2026-11-29 | Thesis boon grants +2 cap with the spell | Free-load would break the conductor pillar; zero cap would make the pick a trap |
| 24 | 2026-11-29 | Lore Pages ship as sealed slots (empty text) | They are Tiff's own notes → Michael writes them (#16) |
| 25 | 2026-11-29 | Ported 6 modifiers: Mana Storm, Gold Rush, Overflow Weather, Geometric Proof, Line Exam, Gravity Bloom (Eclipse, Quiet Study dropped) | GDD names the 3 translations; Eclipse duplicates Null, Quiet Study is pacing-only |
| 26 | 2026-11-29 | CSS tokens: AO structure, Bastion palette (gold/violet), not AO's cyan/magenta values | GDD §10 specifies gold linework on violet glass |
| 27 | 2026-11-29 | Spatial hash is a uniform 3 u grid, not sphere-shell buckets | Same queries, simpler, measured 0.1 ms/step at 400 bodies |
| 28 | 2026-11-29 | Per-act spell attunement (×1, 1.6, 2.5, 3.7, 5.2) | Enemy HP scales by act; without it boons alone can't keep TTK on target |
