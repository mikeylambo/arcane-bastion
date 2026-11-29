import { BOON_ORDER } from "../data/boons";
import { ROUTE } from "../data/spells";
import { WARD_ORDER, WARD_RULES, type WardType } from "../data/wards";
import { canPlace, currentLoad, wardLoad, wardOutput } from "../sim/wards";
import type { Command, StepInput, World } from "../sim/types";
import { angleBetween, DEG, fromLatLon, len, norm, sub, tangentDir, toLatLon, type V3 } from "../sim/vec";

/**
 * A deterministic bot that plays through the same StepInput the player uses:
 * hold Stasis, place/rotate/recall wards, pick boons, trigger Overflow.
 * `passive` never routes (used for the natural-loss proof).
 */
export interface BotOptions { passive?: boolean; followTutorial?: boolean; thinkEvery?: number }

export class Bot {
  private holding = 0;
  private pending: Command[] = [];
  private nextThink = 30;
  constructor(private readonly o: BotOptions = {}) {}

  input(w: World): StepInput {
    const commands: Command[] = [];
    if (w.mode === "draft") {
      const pref = ["expandedMind", "longArc", "conductiveInk", "thesis", "quickStudy", "trifork", "overcharge", "bulwarkGlass", "lightInscription", "lensOfAmplitude", "mirrorFold", "deepReserve"];
      let best = 0, bs = Infinity;
      w.draft.forEach((d, i) => { const r = d.kind === "modifier" ? 50 : pref.indexOf(d.id as string); const score = r < 0 ? BOON_ORDER.length : r; if (score < bs) { bs = score; best = i; } });
      return { stasis: false, commands: [{ type: "pickDraft", index: best }] };
    }
    if (w.mode !== "play") return { stasis: false, commands };
    if (!this.o.passive && w.overflow.charge >= 100 && countAlive(w) >= 12) commands.push({ type: "overflow" });
    if (this.holding > 0) {
      this.holding--;
      if (this.holding === 1) { commands.push(...this.pending); this.pending = []; }
      return { stasis: this.holding > 0, commands };
    }
    if (this.o.passive) return { stasis: false, commands };
    // Tutorial: follow the ghost ward prompt exactly.
    if (this.o.followTutorial && w.tutorial?.ghost && w.reserve > 20) {
      const g = w.tutorial.ghost;
      this.pending = [{ type: "placeWard", ward: g.type, lat: g.lat, lon: g.lon, rot: g.rot }];
      this.holding = 24;
      return { stasis: true, commands };
    }
    if (this.o.followTutorial && w.tutorial && !w.tutorial.done && w.tutorial.beat < 5) return { stasis: false, commands };
    if (w.frame < this.nextThink) return { stasis: false, commands };
    this.nextThink = w.frame + (this.o.thinkEvery ?? 150);
    if (w.reserve < 25) return { stasis: false, commands };
    const plan = planWards(w);
    if (plan.length) { this.pending = plan; this.holding = 18; return { stasis: true, commands }; }
    return { stasis: false, commands };
  }
}

const countAlive = (w: World) => w.threats.reduce((n, t) => n + (t.alive ? 1 : 0), 0);

/** Score a ward at normal n with rotation rot: threats its output cone can reach, weighted by urgency. */
function scoreWard(w: World, n: V3, rot: number): number {
  const pos = { x: n.x * w.bubbleRadius, y: n.y * w.bubbleRadius, z: n.z * w.bubbleRadius };
  const out = wardOutput(n, tangentDir(n, rot));
  let s = 0;
  for (const t of w.threats) {
    if (!t.alive || t.immune) continue;
    const v = sub(t.pos, pos); const l = len(v);
    if (l > ROUTE.outputRange + 2) continue;
    if (angleBetween(v, out) < (ROUTE.outputConeDeg + 8) * DEG) s += 1 + (t.boss === "node" ? 6 : 0) + 3 / Math.max(1, l);
  }
  return s;
}

function planWards(w: World): Command[] {
  const targets = w.formations.filter((f) => f.alive).sort((a, b) => b.urgency - a.urgency).slice(0, 4).map((f) => f.dir);
  const boss = w.boss ? w.threats.find((t) => t.id === w.boss!.threatId) : null;
  if (boss?.alive) targets.unshift(norm(boss.pos));
  if (!targets.length) return [];
  const types = WARD_ORDER.filter((t) => w.availableWards.includes(t) && t !== "delay");
  const cmds: Command[] = [];
  for (const dir of targets) {
    if (w.wards.some((wd) => angleBetween(wd.normal, dir) < 40 * DEG)) continue;
    const ll = toLatLon(dir);
    const lat = Math.max(-72, Math.min(72, Math.round(ll.lat / 15) * 15));
    const lon = Math.round(ll.lon / 15) * 15;
    // Aim the capture point a little short of the target so the output sweeps onto it.
    let best: { type: WardType; rot: number; score: number; lat: number; lon: number } | null = null;
    for (const dLon of [-30, -15, 15, 30]) {
      const n = fromLatLon(lat, lon + dLon);
      for (let rot = 0; rot < 360; rot += WARD_RULES.rotationStepDeg) {
        const sc = scoreWard(w, n, rot);
        for (const type of types) {
          const bonus = type === "fork" ? 1.4 : type === "amplifier" ? 1.15 : type === "fold" ? 0.8 : 1;
          if (!best || sc * bonus > best.score) best = { type, rot, score: sc * bonus, lat, lon: lon + dLon };
        }
      }
    }
    if (!best || best.score < 1) continue;
    const need = wardLoad(w, best.type);
    if (currentLoad(w) + need > w.knowledgeCap) {
      // Recall the ward with the least to do, then reuse its load.
      let worst = -1, ws = Infinity;
      for (const wd of w.wards) { const s = scoreWard(w, wd.normal, wd.rot); if (s < ws) { ws = s; worst = wd.id; } }
      if (worst < 0 || ws > best.score * 0.5) continue;
      cmds.push({ type: "recallWard", id: worst });
      const freed = w.wards.find((x) => x.id === worst)!;
      if (currentLoad(w) - wardLoad(w, freed.type) + need > w.knowledgeCap) continue;
    }
    const ok = canPlace(w, best.type, best.lat, best.lon, -1, true);
    if (!ok.ok) continue;
    cmds.push({ type: "placeWard", ward: best.type, lat: best.lat, lon: best.lon, rot: best.rot });
    if (cmds.length >= 3) break;
  }
  return cmds;
}
