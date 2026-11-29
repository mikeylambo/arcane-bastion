import { describe, expect, it } from "vitest";
import { ACTS, FORMATION_CAP } from "../src/data/acts";
import { RESOURCES } from "../src/data/resources";
import { Bot } from "../src/dev/bot";
import { currentLoad } from "../src/sim/wards";
import type { World } from "../src/sim/types";
import { len } from "../src/sim/vec";
import { createWorld, step } from "../src/sim/world";

const LIMIT = 60 * 60 * 32;

function play(w: World, bot: Bot, check = true): void {
  while (w.mode !== "won" && w.mode !== "lost" && w.frame < LIMIT) {
    step(w, bot.input(w));
    if (!check) continue;
    const forms = w.formations.filter((f) => f.alive).length;
    if (forms > FORMATION_CAP) throw new Error(`formations ${forms} > ${FORMATION_CAP}`);
    if (w.integrity < 0 || w.integrity > 100) throw new Error(`integrity ${w.integrity}`);
    if (currentLoad(w) > w.knowledgeCap) throw new Error(`load ${currentLoad(w)} > cap ${w.knowledgeCap}`);
    const bound = ACTS[w.act - 1].spawnDistance + 12;
    for (const t of w.threats) if (t.alive && len(t.pos) > bound) throw new Error(`threat outside container: ${len(t.pos).toFixed(1)} > ${bound}`);
    for (const t of w.threats) if (t.alive && !Number.isFinite(t.pos.x + t.pos.y + t.pos.z + t.hp)) throw new Error("non-finite threat");
  }
}

function reconcile(w: World): void {
  const expected = w.stats.killScore + RESOURCES.score.perActCleared * w.stats.actsCleared + (w.mode === "won" ? Math.round(w.integrity * RESOURCES.score.integrityPctAtWin) : 0);
  expect(w.score).toBe(expected);
  expect(w.actScore.reduce((a, b) => a + b, 0)).toBe(w.stats.killScore);
}

describe("First 60 Seconds", () => {
  it("the bot follows the prompts and lands the first redirect by t ≤ 35 s", () => {
    const w = createWorld({ seed: 11, tutorial: true });
    const bot = new Bot({ followTutorial: true });
    const beats: number[] = [];
    for (let i = 0; i < 60 * 62; i++) {
      step(w, bot.input(w));
      for (const e of w.events) if (e.type === "tutorial") beats.push(e.beat as number);
    }
    expect(beats).toEqual([1, 2, 3, 3.5, 4, 5, 6]);
    expect(w.stats.firstRedirectFrame).toBeGreaterThan(15 * 60);
    expect(w.stats.firstRedirectFrame).toBeLessThanOrEqual(35 * 60);
    expect(w.stats.routedKills).toBeGreaterThanOrEqual(2);
    expect(w.availableWards).toContain("redirect");
    expect(w.integrity).toBeGreaterThan(90);
  });
});

describe("core loop", () => {
  it("a seeded god-assisted run reaches the win through all 5 acts and terminates", () => {
    const w = createWorld({ seed: 1, god: true });
    const acts = new Set<number>(); const bosses: string[] = []; let fractures = 0;
    const bot = new Bot({});
    while (w.mode !== "won" && w.mode !== "lost" && w.frame < LIMIT) {
      step(w, bot.input(w));
      acts.add(w.act);
      for (const e of w.events) { if (e.type === "bossDefeated") bosses.push(e.boss as string); if (e.type === "fracture") fractures++; }
    }
    expect(w.mode).toBe("won");
    expect([...acts]).toEqual([1, 2, 3, 4, 5]);
    expect(bosses).toEqual(["sentryPrime", "compounder", "examiner", "warden", "serpent"]);
    expect(fractures).toBe(4);
    expect(w.frame / 60).toBeGreaterThan(15 * 60);
    expect(w.frame / 60).toBeLessThan(26 * 60);
    reconcile(w);
  });

  it("a passive run ends in a natural loss and terminates", () => {
    const w = createWorld({ seed: 2 });
    play(w, new Bot({ passive: true }));
    expect(w.mode).toBe("lost");
    expect(w.integrity).toBe(0);
    reconcile(w);
  });

  it("10 random-seed bot runs: zero errors, invariants hold, every run terminates", () => {
    for (let i = 0; i < 10; i++) {
      const seed = 1000 + i * 7919;
      const w = createWorld({ seed, meta: { unlockedSpells: ["lance", "nova", "slow", "gravity", "echo"], unlockedWards: ["fold", "amplifier", "delay"] } });
      play(w, new Bot({}));
      expect(["won", "lost"]).toContain(w.mode);
      reconcile(w);
    }
  });
});
