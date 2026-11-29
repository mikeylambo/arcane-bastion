// Boss TTK + density per act across seeds: npx vite-node tools/ttk.ts -- <seeds>
import { BOSSES } from "../src/data/bosses";
import { Bot } from "../src/dev/bot";
import { createWorld, step } from "../src/sim/world";

const n = Number(process.argv.slice(2).filter((a) => a !== "--")[0] ?? 4);
const ttk: Record<string, number[]> = {}; const peaks: number[][] = [[], [], [], [], []]; const drafts: number[] = []; const lens: number[] = [];
for (let seed = 1; seed <= n; seed++) {
  const w = createWorld({ seed, god: true, meta: { unlockedSpells: (process.env.SPELLS ?? "").split(",").filter(Boolean) as never } });
  const bot = new Bot({});
  let bossStart = -1; let peak = 0;
  while (w.mode !== "won" && w.mode !== "lost" && w.frame < 60 * 60 * 40) {
    const act = w.act;
    step(w, bot.input(w));
    peak = Math.max(peak, w.threats.filter((t) => t.alive && t.boss === "none").length);
    for (const e of w.events) if (e.type === "bossSpawn") bossStart = w.frame; else if (e.type === "bossDefeated") { (ttk[e.boss as string] ??= []).push((w.frame - bossStart) / 60); bossStart = -1; }
    if (w.act !== act || w.mode === "won") { peaks[act - 1].push(peak); peak = 0; }
  }
  drafts.push(w.draftsTaken); lens.push(Math.round(w.frame / 60));
}
for (const [id, v] of Object.entries(ttk)) console.log(id.padEnd(12), "target", BOSSES[id as keyof typeof BOSSES].ttkSeconds, "got", v.map((x) => x.toFixed(0)).join(","), "mean", (v.reduce((a, b) => a + b, 0) / v.length).toFixed(0));
console.log("peak bodies per act", peaks.map((p) => Math.max(...p)).join(","), "drafts", drafts.join(","), "run s", lens.join(","));
