import { spawnFormation } from "./director";
import type { World } from "./types";
import { add, angleBetween, fromLatLon, rotateAround, scale, DEG, norm } from "./vec";
import { refreshWardGeometry } from "./wards";
import { WARD_RULES } from "../data/wards";

/**
 * First 60 Seconds (GDD §9), scripted beat by beat.
 * Beats: 0 mood · 1 three mites at 3 s · 2 first casts at 8 s · 3 two mites behind + Stasis prompt at 15 s
 * · 4 routed kill (the ghost Fork) · 5 wave of 8 from three directions, Redirect granted at 35 s · done at 60 s.
 */
export const TUTORIAL_GHOST = { type: "fork" as const, lat: 0, lon: 150, rot: 90 };

export function tutorialSpawnsBehind(w: World): Array<{ x: number; y: number; z: number }> {
  // Two mites sit where the ghost Fork's two branches point, so the routed cast kills both.
  const probe = { id: -1, type: TUTORIAL_GHOST.type, lat: TUTORIAL_GHOST.lat, lon: TUTORIAL_GHOST.lon, rot: TUTORIAL_GHOST.rot,
    normal: { x: 0, y: 0, z: 1 }, tangent: { x: 0, y: 1, z: 0 }, pos: { x: 0, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 }, disabled: 0, flare: 0, placedFrame: 0 };
  refreshWardGeometry(w, probe);
  return [-1, 1].map((s) => add(probe.pos, scale(norm(rotateAround(probe.out, probe.normal, s * WARD_RULES.forkAngleDeg * DEG)), 8)));
}

export function updateTutorial(w: World): void {
  const t = w.tutorial;
  if (!t || t.done) return;
  t.frame++;
  const s = t.frame / 60;
  const slow = (ids: number[], speed: number) => { for (const id of ids) { const th = w.threats.find((x) => x.id === id); if (th) th.speed = speed; } };
  if (t.beat === 0 && s >= 3) {
    t.beat = 1;
    const f1 = spawnFormation(w, "nibbler", 0, fromLatLon(0, 0), "flock", 7);
    const mk = (lat: number, lon: number, d: number) => {
      const f = spawnFormation(w, "nibbler", 1, fromLatLon(lat, lon), "flock", d);
      slow(f.members, 0.22);
      return f;
    };
    mk(2, -8, 7.2); mk(-3, 20, 7.8); mk(4, 75, 13.5);
    f1.alive = false;
    w.events.push({ type: "tutorial", beat: 1, prompt: "orbit" });
  }
  if (t.beat === 1 && s >= 8) { t.beat = 2; w.spellCooldowns.chain = 0; w.events.push({ type: "tutorial", beat: 2 }); }
  if (t.beat === 2 && s >= 15) {
    t.beat = 3;
    for (const p of tutorialSpawnsBehind(w)) {
      const f = spawnFormation(w, "nibbler", 1, norm(p), "flock", Math.hypot(p.x, p.y, p.z));
      slow(f.members, 0.12);
    }
    t.ghost = { ...TUTORIAL_GHOST };
    w.events.push({ type: "tutorial", beat: 3, prompt: "stasis" });
  }
  if (t.beat === 3 && t.ghost) {
    const g = fromLatLon(t.ghost.lat, t.ghost.lon);
    if (w.wards.some((wd) => wd.type === t.ghost!.type && angleBetween(wd.normal, g) < 20 * DEG)) { t.ghost = null; w.events.push({ type: "tutorial", beat: 3.5 }); }
  }
  if (t.beat === 3 && w.stats.firstRedirectFrame >= 0) { t.beat = 4; t.ghost = null; w.events.push({ type: "tutorial", beat: 4 }); }
  if ((t.beat === 3 || t.beat === 4) && s >= 35 && (t.beat === 4 || s >= 45)) {
    t.beat = 5; t.ghost = null;
    if (!w.availableWards.includes("redirect")) w.availableWards.unshift("redirect");
    for (const lon of [40, 160, 280]) {
      const f = spawnFormation(w, "nibbler", lon === 160 ? 2 : 3, fromLatLon(w.rng.range(-8, 8), lon + w.rng.range(-10, 10)), "flock", 8.5);
      slow(f.members, 0.55);
    }
    w.events.push({ type: "tutorial", beat: 5, prompt: "free" });
  }
  if (s >= 60) { t.done = true; w.events.push({ type: "tutorial", beat: 6 }); }
}
