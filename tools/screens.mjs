// Captures every scene, boss and Fracture frame to verification/screens/ (BUILD_BRIEF §5, §4.7).
import fs from "node:fs";
import path from "node:path";
import { serve, launch, chromium } from "./serve.mjs";

const OUT = path.resolve("verification/screens");
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2];
const { server, url } = await serve(path.resolve("dist"));
const browser = await launch(chromium);
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, name + ".png") }); console.log("  ✓", name); };
const ev = (fn, arg) => page.evaluate(fn, arg);
const settle = (ms = 350) => page.waitForTimeout(ms);
/** Step the sim until fresh beam segments exist, so the shot shows lightning mid-flight. */
const untilBeams = (min = 3, max = 600) => ev(([min, max]) => { const d = window.__dev; for (let i = 0; i < max; i++) { d.advance(1); const w = d.world(); if (w.segments.filter((s) => s.frame >= w.frame - 2).length >= min) return i; } return -1; }, [min, max]);

async function fresh(opts = {}) {
  await page.goto(url);
  await page.waitForFunction(() => window.__dev?.state().mode === "title", null, { timeout: 30000 });
  if (opts.title) return;
  await ev((o) => { window.__dev.start(o); window.__dev.freeze(true); }, opts.run ?? { seed: 7 });
  await settle(200);
}

const scenes = {
  async boot() { await page.goto(url); await page.waitForTimeout(900); await shot("01-boot"); },
  async title() { await fresh({ title: true }); await settle(1600); await shot("02-title"); },
  async loadout() { await fresh({ title: true }); await page.click("#title .btn"); await settle(800); await shot("03-loadout"); },
  async first60() {
    await fresh({ run: { seed: 11, tutorial: true } });
    await ev(() => window.__dev.advance(60 * 5)); await shot("04-first60-mites");
    await ev(() => window.__dev.advance(60 * 3 + 30)); await untilBeams(1, 120); await shot("05-first60-autocast");
    await ev(() => { window.__dev.advance(60 * 7); window.__dev.stasis(true); window.__dev.freeze(false); });
    await settle(900); await ev(() => window.__dev.freeze(true)); await shot("06-first60-stasis-ghost");
    await ev(() => { window.__dev.placeWard("fork", 0, 150, 90); window.__dev.stasis(false); window.__dev.freeze(false); }); await settle(400); await ev(() => window.__dev.freeze(true));
    await untilBeams(3, 300); await shot("07-first60-routed-fork");
  },
  async combat() {
    for (const act of [1, 2, 3, 4, 5]) {
      await fresh({ run: { seed: 20 + act, act } });
      await ev(() => window.__dev.bot(true));
      await ev(() => window.__dev.advance(60 * 75));
      await untilBeams(4, 600);
      await shot(`1${act}-act${act}-combat`);
      if (act === 1) {
        const area = await ev(() => window.__dev.hudArea());
        fs.writeFileSync(path.join(OUT, "hud-area.json"), JSON.stringify({ hudArea: area, limit: 0.12, pass: area <= 0.12 }, null, 2));
        console.log("  HUD area", (area * 100).toFixed(2) + "%");
      }
    }
  },
  async stasis() {
    await fresh({ run: { seed: 31 } });
    await ev(() => { window.__dev.bot(true); window.__dev.advance(60 * 40); window.__dev.bot(false); window.__dev.stasis(true); window.__dev.freeze(false); });
    await settle(700);
    await ev(() => { window.__dev.cursor(15, 30); window.__dev.freeze(true); }); await settle(300);
    await shot("20-stasis-placement");
  },
  async draft() { await fresh({ run: { seed: 41 } }); await ev(() => { window.__dev.bot(true); window.__dev.advance(600); window.__dev.bot(false); window.__dev.draft(); }); await settle(900); await shot("21-boon-draft"); },
  async bosses() {
    const ids = ["sentryPrime", "compounder", "examiner", "warden", "serpent"];
    for (let i = 0; i < 5; i++) {
      await fresh({ run: { seed: 50 + i, act: i + 1 } });
      await ev((id) => { window.__dev.god(true); window.__dev.bot(true); window.__dev.advance(60 * 30); window.__dev.boss(id); window.__dev.advance(60 * 9); }, ids[i]);
      if (ids[i] === "compounder") await ev(() => { for (let k = 0; k < 900; k++) { window.__dev.advance(1); const b = window.__dev.world().boss; if (b && b.burstRadius > 0 && b.burstRadius < 7) break; } });
      if (ids[i] === "examiner") await ev(() => { for (let k = 0; k < 900; k++) { window.__dev.advance(1); const b = window.__dev.world().boss; if (b && b.examDisabled) break; } });
      await untilBeams(3, 400);
      await shot(`3${i}-boss-${ids[i]}`);
    }
  },
  async fracture() {
    await fresh({ run: { seed: 61 } });
    await ev(() => { window.__dev.bot(true); window.__dev.advance(60 * 30); window.__dev.fracture(); });
    const frames = [["40-fracture-crack", 30], ["41-fracture-shatter", 20], ["42-fracture-mid-zoom", 55], ["43-fracture-reveal", 54], ["44-fracture-settled", 60]];
    for (const [name, n] of frames) { await ev((n) => window.__dev.advance(n), n); await settle(150); await shot(name); }
  },
  async endings() {
    await fresh({ run: { seed: 71, act: 5 } });
    await ev(() => { window.__dev.bot(true); window.__dev.advance(60 * 20); window.__dev.win(); window.__dev.freeze(false); });
    await settle(2500); await shot("50-final-reveal");
    await page.waitForFunction(() => window.__dev.state().mode === "results", null, { timeout: 90000 }); await settle(1800); await shot("51-results-victory");
    await fresh({ run: { seed: 72 } });
    await ev(() => { window.__dev.bot(true); window.__dev.advance(60 * 30); window.__dev.lose(); window.__dev.freeze(false); });
    await page.waitForFunction(() => window.__dev.state().mode === "results", null, { timeout: 90000 }); await settle(1800); await shot("52-results-defeat");
  },
  async menus() {
    await fresh({ title: true });
    for (const [i, name] of [[1, "60-research"], [2, "61-codex"], [3, "62-settings"]]) {
      await page.evaluate((i) => document.querySelectorAll("#title .btn")[i].click(), i); await settle(700); await shot(name);
      await page.keyboard.press("Escape"); await settle(500);
    }
    await ev(() => { window.__dev.start({ seed: 9 }); window.__dev.bot(true); window.__dev.advance(1200); window.__dev.pause(); }); await settle(700); await shot("63-pause");
  }
};

for (const [name, fn] of Object.entries(scenes)) {
  if (only && !only.split(",").includes(name)) continue;
  console.log(name);
  try { await fn(); } catch (e) { errors.push(`${name}: ${e}`); console.error("  ✗", name, e.message); }
}
await browser.close(); server.close();
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
