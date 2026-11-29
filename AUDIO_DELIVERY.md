# AUDIO DELIVERY — Arcane Bastion

Everything currently plays from the synthesized engine (`src/audio/engine.ts`). Delivered files go in `public/assets/audio/` and are mapped in the manifest; anything missing stays synthesized.

**Thesis:** the orchestra is the network. Spell hits land on the 1/16 grid at the act BPM in the act key's minor pentatonic, so stems must be in these keys and tempos.

| Act | BPM | Key (root) |
|---|---|---|
| I Ring | 96 | A minor |
| II Bands | 104 | B minor |
| III Sphere | 110 | D minor |
| IV Lattice | 118 | E minor |
| V Archive | 124 | F♯ minor |

## Music
- **5 act themes**, loopable 64 bars, stems: `pad`, `pulse`, `arp`, `drums`. Layering: pad + pulse from start, +arp at wave 3, +drums at the boss.
- **Stasis choir pad**: sustained "ah" choir, key-agnostic drone on the root, 8 s loop (the engine low-passes the master at 800 Hz).
- **Fracture swell**: brass + choir rising 2.5 s into silence, ending on the next act's root.
- **Boss layers**: one extra stem per boss (full band), same tempo/key as its act.

## SFX
- **Crackle set**: 6 short (< 120 ms) lightning crackles, unpitched noise; the engine adds the pitched note.
- **Ward chimes**: 5 bell pitches: C5, E5, G5, A5, C6 (Redirect, Fork, Fold, Amplifier, Delay).
- Glass tick (Integrity hit), glass crack sequence, shatter, overflow bass drop, ward place thud, invalid buzz.

## Tiff voice
Slots are defined in `src/data/voice.ts` (run start, Fracture ×4, 5 boss intros, Overflow, win, loss, Stasis) with **empty text: Michael writes every line**. Subtitles show nothing until a line exists. Record after the 3D art is approved (DECISIONS #12). Files: `public/assets/voice/<slot>.ogg`, manifest key `voice.<slot>`.
