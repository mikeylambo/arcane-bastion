# ASSET DELIVERY — Tiff (Meshy 3D)

Everything except Tiff is procedural final. Tiff loads through `public/assets/manifest.json`; an empty or missing entry keeps the procedural stand-in, with no code change.

## 1. Concept turnaround (source of truth)
Sources: `reference/tiff_sheet.png`, Arcane Overflow `Character Look Sheets.pdf`, and the existing base/cloak/cube PNGs.

Prompt (GPT image, 4-view turnaround: front, ¾, side, back, neutral A-pose, plain #1a1430 background):
> Full-body character turnaround of Tiff, a young arcane accountant mage. Shoulder-length wavy honey-blonde hair, round thin gold-rimmed glasses, green eyes, calm half-smile. Deep violet hooded robe-coat (#a35cff family, shadows #3b1a6e) with thin gold (#ffd166) trim and faint gold glyph embroidery, high black collar, twin gold ring-chain brooch at the chest with a diamond pendant, dark bodice, brown leather belt with gold buckle and hanging chain, short dark skirt, brown thigh strap, tall brown heeled boots with gold plates. Wide flared cape open at the front. Left palm raised and **empty** (the green cube is a separate mesh). No glow baked into textures, no magic effects, flat even lighting, clean silhouette, anime-painterly game-character style.

Palette lock: violet #a35cff, gold #ffd166, green #57ff91 (cube and eyes only).

## 2. Meshy image-to-3D
- Mode: Image to 3D, multi-view (feed the 4 views). Topology: quad, target ~30k (decimated later). Texture: PBR off → base color only, 2048².
- Symmetry: on. Pose: A-pose. Art style: stylized.

## 3. Auto-rig + animation
Meshy auto-rig (humanoid). 9 clips, exported as separate GLBs or embedded with these names:
`idle` (float, cross-legged), `cast`, `cast2`, `stasis` (arms open, channel), `hit` (flinch), `overflow` (left palm raised high), `fracture` (looks up in awe), `death` (collapse for shatter-dissolve), `victory`.

## 4. Blender cleanup
1. Decimate to ≤ 25k tris (Collapse, preserve UVs, check the face and hands).
2. Delete any cube in the palm; keep the palm empty and fix the fingers in rest pose.
3. Material slots: `tiff_skin`, `tiff_hair`, `tiff_robe`, `tiff_trim`, `tiff_boots` (the game swaps them to toon + rim).
4. Apply scale; Y-up; 1 u = 1 m; height 1.6 m; origin at the pelvis.

## 5. GLB export
glTF Binary, +Y up, apply modifiers, include animations, 2048² albedo, names `tiff_*`. Put files in `public/assets/tiff/` and fill the manifest:
```json
{ "tiff.model": "assets/tiff/tiff.glb", "tiff.anim.idle": "assets/tiff/idle.glb", "tiff.anim.cast": "assets/tiff/cast.glb", ... }
```
The game scales to 1.6 u, toon-shades it and keeps the procedural cube orbiting the left palm.
