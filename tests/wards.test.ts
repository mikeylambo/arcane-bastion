import { describe, expect, it } from "vitest";
import { WARD_RULES } from "../src/data/wards";
import { currentLoad } from "../src/sim/wards";
import { add, angleBetween, DEG, norm, rotateAround, scale, sub } from "../src/sim/vec";
import { step } from "../src/sim/world";
import { castNow, mite, run, sandbox, ward } from "./helpers";

const branch = (wd: { pos: { x: number; y: number; z: number }; out: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } }, deg: number, d: number) =>
  add(wd.pos, scale(norm(rotateAround(wd.out, wd.normal, deg * DEG)), d));

describe("Fork ward (feel-gate proof)", () => {
  it("the beam passes through the Fork and kills both targets", () => {
    const w = sandbox();
    const f = ward(w, "fork", 0, 150, 90);
    const a = mite(w, branch(f, -WARD_RULES.forkAngleDeg, 8));
    const b = mite(w, branch(f, WARD_RULES.forkAngleDeg, 8));
    castNow(w);
    const segs = w.segments.filter((s) => s.kind === "chain");
    // Tiff → ward, then ward → each target.
    expect(segs.some((s) => Math.hypot(s.b.x - f.pos.x, s.b.y - f.pos.y, s.b.z - f.pos.z) < 1e-6)).toBe(true);
    const fromWard = segs.filter((s) => Math.hypot(s.a.x - f.pos.x, s.a.y - f.pos.y, s.a.z - f.pos.z) < 1e-6);
    expect(fromWard.length).toBe(2);
    expect(a.alive).toBe(false);
    expect(b.alive).toBe(false);
    expect(w.stats.routedKills).toBe(2);
    expect(w.stats.firstRedirectFrame).toBeGreaterThanOrEqual(0);
  });
});

describe("ward rules", () => {
  it("Redirect: output follows the ward direction", () => {
    const w = sandbox();
    const r = ward(w, "redirect", 0, 0, 0);
    const t = mite(w, add(r.pos, scale(r.out, 5)), "gobbler", 9999);
    castNow(w);
    const s = w.segments.find((x) => x.a.x === r.pos.x && x.a.z === r.pos.z && x.kind === "chain")!;
    expect(angleBetween(sub(s.b, s.a), r.out)).toBeLessThan(0.01);
    expect(t.hp).toBeLessThan(9999);
  });

  it("Fork: each branch carries 70%", () => {
    const w = sandbox();
    const f = ward(w, "fork", 0, 0, 90);
    const a = mite(w, branch(f, -35, 5), "gobbler", 9999);
    mite(w, branch(f, 35, 5), "gobbler", 9999);
    castNow(w);
    const hit = 9999 - a.hp;
    const direct = sandbox();
    const d = mite(direct, scale(norm(a.pos), 4.5), "gobbler", 9999);
    castNow(direct);
    expect(hit / (9999 - d.hp)).toBeCloseTo(WARD_RULES.forkDamage, 2);
  });

  it("Fold: exits from the antipodal point", () => {
    const w = sandbox();
    const f = ward(w, "fold", 10, 30, 0);
    const anti = scale(f.pos, -1);
    const out = norm(add(scale(f.tangent, Math.cos(40 * DEG)), scale(f.normal, -Math.sin(40 * DEG))));
    const t = mite(w, add(anti, scale(out, 5)), "gobbler", 9999);
    castNow(w);
    expect(w.segments.some((s) => Math.hypot(s.a.x - anti.x, s.a.y - anti.y, s.a.z - anti.z) < 1e-6)).toBe(true);
    expect(t.hp).toBeLessThan(9999);
  });

  it("Amplifier: +50% damage and one fewer hop", () => {
    const mk = (amp: boolean) => {
      const w = sandbox();
      const wd = ward(w, amp ? "amplifier" : "redirect", 0, 0, 0);
      const first = mite(w, add(wd.pos, scale(wd.out, 4)), "gobbler", 9999);
      // A line of hop targets beyond the first.
      for (let i = 1; i <= 8; i++) mite(w, add(first.pos, scale(wd.out, i * 2)), "gobbler", 9999);
      castNow(w);
      return { dmg: 9999 - first.hp, strikes: w.stats.hops };
    };
    const plain = mk(false), amp = mk(true);
    expect(amp.dmg / plain.dmg).toBeCloseTo(1.5, 2);
    expect(plain.strikes - amp.strikes).toBe(1);
  });

  it("Delay: holds the spell 30 frames, then releases", () => {
    const w = sandbox();
    const wd = ward(w, "delay", 0, 0, 0);
    const t = mite(w, add(wd.pos, scale(wd.out, 4)), "gobbler", 9999);
    castNow(w);
    expect(t.hp).toBe(9999);
    run(w, WARD_RULES.delayFrames - 2);
    expect(t.hp).toBe(9999);
    run(w, 3);
    expect(t.hp).toBeLessThan(9999);
  });

  it("a spell passes through a given ward at most once per cast (no infinite loop)", () => {
    const w = sandbox();
    // Two redirects facing each other: without the rule this would ping-pong forever.
    const a = ward(w, "redirect", 0, 0, 90);
    const b = ward(w, "redirect", 0, 40, 270);
    castNow(w);
    const entries = w.segments.filter((s) => s.kind === "chain" && (Math.hypot(s.b.x - a.pos.x, s.b.z - a.pos.z) < 1e-6 || Math.hypot(s.b.x - b.pos.x, s.b.z - b.pos.z) < 1e-6));
    expect(entries.length).toBeLessThanOrEqual(2);
    expect(w.segments.length).toBeLessThan(48);
  });

  it("no-infinite-loop invariant: a dense random network always terminates under the segment cap", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const w = sandbox(seed);
      w.knowledgeCap = 999;
      for (let i = 0; i < 18; i++) {
        try { ward(w, w.rng.pick(["redirect", "fork", "fold", "amplifier"] as const), w.rng.int(-5, 5) * 15, w.rng.int(0, 23) * 15, w.rng.int(0, 11) * 30); } catch { /* spacing */ }
      }
      for (let i = 0; i < 30; i++) mite(w, { x: w.rng.range(-8, 8), y: w.rng.range(-6, 6), z: w.rng.range(-8, 8) }, "gobbler", 1e6);
      castNow(w);
      expect(w.segments.length).toBeLessThanOrEqual(48 * 3);
    }
  });

  it("Knowledge load never exceeds the cap", () => {
    const w = sandbox(3);
    w.stasis = true;
    let rejected = 0;
    for (let i = 0; i < 40; i++) {
      step(w, { stasis: true, commands: [{ type: "placeWard", ward: "fork", lat: (i % 5) * 15 - 30, lon: i * 23, rot: 0 }] });
      if (w.events.some((e) => e.type === "wardInvalid" && e.reason === "load")) rejected++;
      expect(currentLoad(w)).toBeLessThanOrEqual(w.knowledgeCap);
    }
    expect(rejected).toBeGreaterThan(0);
  });

  it("wards can only be placed in Stasis", () => {
    const w = sandbox(4);
    step(w, { stasis: false, commands: [{ type: "placeWard", ward: "redirect", lat: 0, lon: 0, rot: 0 }] });
    expect(w.wards.length).toBe(0);
    step(w, { stasis: true, commands: [] });
    step(w, { stasis: true, commands: [{ type: "placeWard", ward: "redirect", lat: 0, lon: 0, rot: 0 }] });
    expect(w.wards.length).toBe(1);
  });

  it("Null absorbs the first beam unless amplified", () => {
    const w = sandbox();
    const n = mite(w, { x: 0, y: 0, z: 4.5 }, "null");
    const hp = n.hp;
    castNow(w);
    expect(n.hp).toBe(hp);
    expect(n.shield).toBe(false);
    const w2 = sandbox();
    const amp = ward(w2, "amplifier", 0, 0, 0);
    const n2 = mite(w2, add(amp.pos, scale(amp.out, 4)), "null", 9999);
    castNow(w2);
    expect(n2.hp).toBeLessThan(9999);
  });
});
