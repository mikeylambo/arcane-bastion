import * as THREE from "three";
import { GLYPH_REGISTRY, WARD_GLYPH } from "../data/glyphs";
import { WARD_ORDER, type WardType } from "../data/wards";

/** Paints the ward rune atlas (512², 5 cells) from the glyph registry. Final procedural art. */
export function buildRuneAtlas(): { texture: THREE.CanvasTexture; cell: (t: WardType) => THREE.Vector4 } {
  const size = 512; const cellW = size / 4;
  const c = document.createElement("canvas"); c.width = size; c.height = size;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, size, size);
  const cells = new Map<WardType, THREE.Vector4>();
  WARD_ORDER.forEach((type, i) => {
    const cx = (i % 4) * cellW + cellW / 2, cy = Math.floor(i / 4) * cellW + cellW / 2;
    cells.set(type, new THREE.Vector4((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 4, 1 / 4, 1 / 4));
    const label = GLYPH_REGISTRY[WARD_GLYPH[type]].label;
    let seed = 0; for (const ch of label) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    g.save(); g.translate(cx, cy);
    g.strokeStyle = "rgba(220,255,230,1)"; g.lineCap = "round"; g.lineJoin = "round";
    g.shadowColor = "rgba(87,255,145,0.9)"; g.shadowBlur = 8;
    const R = cellW * 0.42;
    g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, R * 0.82, 0, Math.PI * 2); g.stroke();
    // Tick marks seeded from the glyph label.
    const ticks = 8 + Math.floor(rnd() * 10);
    for (let k = 0; k < ticks; k++) { const a = (k / ticks) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82); g.lineTo(Math.cos(a) * R * (0.7 - rnd() * 0.08), Math.sin(a) * R * (0.7 - rnd() * 0.08)); g.stroke(); }
    g.lineWidth = 4;
    g.beginPath();
    switch (type) {
      case "redirect": g.moveTo(-R * 0.4, R * 0.35); g.lineTo(0, -R * 0.45); g.lineTo(R * 0.4, R * 0.35); g.moveTo(0, -R * 0.45); g.lineTo(0, R * 0.5); break;
      case "fork": g.moveTo(0, R * 0.5); g.lineTo(0, 0); g.lineTo(-R * 0.4, -R * 0.45); g.moveTo(0, 0); g.lineTo(R * 0.4, -R * 0.45); break;
      case "fold": g.arc(0, 0, R * 0.32, 0, Math.PI * 2); g.moveTo(-R * 0.55, 0); g.lineTo(R * 0.55, 0); g.moveTo(0, -R * 0.55); g.lineTo(0, R * 0.55); break;
      case "amplifier": g.moveTo(-R * 0.45, R * 0.4); g.lineTo(0, -R * 0.15); g.lineTo(R * 0.45, R * 0.4); g.moveTo(-R * 0.45, R * 0.05); g.lineTo(0, -R * 0.5); g.lineTo(R * 0.45, R * 0.05); break;
      case "delay": g.arc(0, 0, R * 0.42, -Math.PI / 2, Math.PI * 1.1); g.moveTo(0, 0); g.lineTo(0, -R * 0.3); g.moveTo(0, 0); g.lineTo(R * 0.22, R * 0.1); break;
    }
    g.stroke();
    // Seeded inner glyph strokes.
    g.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) { const a = rnd() * Math.PI * 2, r1 = R * (0.55 + rnd() * 0.1); g.beginPath(); g.arc(0, 0, r1, a, a + 0.4 + rnd() * 0.6); g.stroke(); }
    g.restore();
  });
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, cell: (t) => cells.get(t)! };
}
