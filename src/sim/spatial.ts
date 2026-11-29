import type { Threat } from "./types";
import type { V3 } from "./vec";

/**
 * Uniform spatial hash for nearest-threat queries. Rebuilt each step (≤ 400 bodies).
 * Cell keys are packed integers; cells are reused across rebuilds to avoid garbage.
 */
export class SpatialHash {
  private cells = new Map<number, Threat[]>();
  private used: Threat[][] = [];
  constructor(readonly cell = 3) {}

  private key(ix: number, iy: number, iz: number): number { return ((ix + 512) * 1024 + (iy + 512)) * 1024 + (iz + 512); }

  rebuild(threats: Threat[]): void {
    for (const arr of this.used) arr.length = 0;
    this.used.length = 0;
    for (const t of threats) {
      if (!t.alive) continue;
      const k = this.key(Math.floor(t.pos.x / this.cell), Math.floor(t.pos.y / this.cell), Math.floor(t.pos.z / this.cell));
      let arr = this.cells.get(k);
      if (!arr) { arr = []; this.cells.set(k, arr); }
      if (arr.length === 0) this.used.push(arr);
      arr.push(t);
    }
  }

  /** Calls fn for every threat in cells overlapping the sphere (p, r). */
  query(p: V3, r: number, fn: (t: Threat) => void): void {
    const c = this.cell;
    const x0 = Math.floor((p.x - r) / c), x1 = Math.floor((p.x + r) / c);
    const y0 = Math.floor((p.y - r) / c), y1 = Math.floor((p.y + r) / c);
    const z0 = Math.floor((p.z - r) / c), z1 = Math.floor((p.z + r) / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const arr = this.cells.get(this.key(x, y, z));
      if (arr) for (const t of arr) fn(t);
    }
  }
}
