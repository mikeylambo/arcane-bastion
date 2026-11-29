import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Bot } from "../src/dev/bot";
import { createWorld, stateHash, step } from "../src/sim/world";

/**
 * Golden master, ported from the Arcane Overflow pattern (tools/golden-master.js): fixed seeds, exact fixed steps,
 * full-state hashes at checkpoints. Any change in sim behaviour changes a hash. Record intentionally:
 *   npm run golden:record   (review the diff!)
 */
const FILE = new URL("./golden-master.json", import.meta.url);
const SCENARIOS = [
  { name: "seed-1-bot", seed: 1, tutorial: false, checkpoints: [60, 600, 3600, 10800] },
  { name: "seed-987654-bot", seed: 987654, tutorial: false, checkpoints: [60, 600, 3600, 10800] },
  { name: "seed-42-tutorial", seed: 42, tutorial: true, checkpoints: [60, 1800, 3600] }
];

function runScenario(s: (typeof SCENARIOS)[number]): Record<string, string> {
  const w = createWorld({ seed: s.seed, tutorial: s.tutorial });
  const bot = new Bot({ followTutorial: true });
  const out: Record<string, string> = {};
  const last = s.checkpoints[s.checkpoints.length - 1];
  for (let f = 1; f <= last; f++) {
    step(w, bot.input(w));
    if (s.checkpoints.includes(f)) out[f] = stateHash(w);
  }
  return out;
}

describe("golden master", () => {
  it("same seed + same inputs → identical hashes (determinism)", () => {
    expect(runScenario(SCENARIOS[0])).toEqual(runScenario(SCENARIOS[0]));
  });
  it("matches the recorded baseline", () => {
    const now = Object.fromEntries(SCENARIOS.map((s) => [s.name, runScenario(s)]));
    if (process.env.GOLDEN_RECORD || !existsSync(FILE)) { writeFileSync(FILE, JSON.stringify(now, null, 2) + "\n"); return; }
    expect(now).toEqual(JSON.parse(readFileSync(FILE, "utf8")));
  });
});
