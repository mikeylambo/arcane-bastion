// Headless run: npx vite-node tools/run-sim.ts -- <seed> [god|passive] [tutorial]
import { Bot } from "../src/dev/bot";
import { createWorld, step } from "../src/sim/world";

const [seedArg, mode, tut] = process.argv.slice(2).filter((a) => a !== "--");
const seed = Number(seedArg ?? 1);
const w = createWorld({ seed, god: mode === "god", tutorial: tut === "tutorial" });
const bot = new Bot({ passive: mode === "passive", followTutorial: true });
const t0 = Date.now();
let lastAct = 1; let peakBodies = 0; let peakForm = 0;
while (w.mode !== "won" && w.mode !== "lost" && w.frame < 60 * 60 * 40) {
  step(w, bot.input(w));
  const bodies = w.threats.filter((t) => t.alive).length; peakBodies = Math.max(peakBodies, bodies);
  peakForm = Math.max(peakForm, w.formations.filter((f) => f.alive).length);
  if (w.act !== lastAct || w.frame % 3600 === 0) {
    console.log(`t=${(w.frame / 60).toFixed(0)}s act=${w.act} wave=${w.wave} int=${w.integrity.toFixed(0)} kills=${w.stats.kills} insight=${w.insight.toFixed(0)} drafts=${w.draftsTaken} wards=${w.wards.length} load cap=${w.knowledgeCap} boss=${w.boss?.id ?? "-"} bossHp=${w.boss ? (w.threats.find((t) => t.id === w.boss!.threatId)?.hp ?? 0).toFixed(0) : "-"} bodies=${bodies} spells=${w.spells.join(",")}`);
    lastAct = w.act;
  }
}
console.log(`END mode=${w.mode} t=${(w.frame / 60).toFixed(0)}s act=${w.act} score=${w.score} kills=${w.stats.kills} maxChain=${w.stats.maxChain} firstRedirect=${(w.stats.firstRedirectFrame / 60).toFixed(1)}s peakBodies=${peakBodies} peakForm=${peakForm} boons=${JSON.stringify(w.boons)} mods=${w.modifiers} wall=${Date.now() - t0}ms`);
