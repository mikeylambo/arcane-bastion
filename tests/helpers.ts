import { spawnThreat } from "../src/sim/threats";
import type { FamilyId } from "../src/data/enemies";
import type { WardType } from "../src/data/wards";
import type { StepInput, World } from "../src/sim/types";
import { createWorld, step } from "../src/sim/world";
import { fromLatLon, scale, type V3 } from "../src/sim/vec";
import { placeWard } from "../src/sim/wards";

export const idle: StepInput = { stasis: false, commands: [] };

/** A quiet sandbox: no director spawns (tutorial gate holds), Chain Lightning ready. */
export function sandbox(seed = 7, opts: { spells?: World["spells"]; wards?: WardType[] } = {}): World {
  const w = createWorld({ seed, loadout: { spells: opts.spells ?? ["chain"], wards: opts.wards ?? ["redirect", "fork", "fold", "amplifier", "delay"] } });
  w.tutorial = { beat: 99, frame: 0, ghost: null, done: false }; // holds the director
  w.spawnTimer = 1e9;
  for (const s of w.spells) w.spellCooldowns[s] = 1e9;
  return w;
}

export function mite(w: World, at: V3, family: FamilyId = "nibbler", hp?: number) {
  const t = spawnThreat(w, family, at, -1, hp ? { hp } : {});
  t.speed = 0;
  return t;
}

export const atLatLon = (lat: number, lon: number, d: number) => scale(fromLatLon(lat, lon), d);

export function ward(w: World, type: WardType, lat: number, lon: number, rot: number) {
  const r = placeWard(w, type, lat, lon, rot, true);
  if (!r.ok) throw new Error(`ward rejected: ${r.reason}`);
  return r.ward;
}

export function castNow(w: World, spell: World["spells"][number] = "chain") {
  w.spellCooldowns[spell] = 0;
  step(w, idle);
  w.spellCooldowns[spell] = 1e9;
}

export function run(w: World, frames: number, input: StepInput = idle) { for (let i = 0; i < frames; i++) step(w, input); }
