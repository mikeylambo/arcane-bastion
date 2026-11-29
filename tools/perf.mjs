// Peak perf sample: Act 5, 400 bodies / 24 formations, Overflow active. Reports p50/p95 frame time.
// NOTE: headless Chromium here renders with SwiftShader (CPU), so absolute numbers are a pessimistic bound,
// not a GPU measurement. Real-device numbers need a GPU run (Steam Deck: 1280×800, target 25 ms).
import fs from "node:fs";
import path from "node:path";
import { serve, launch, chromium } from "./serve.mjs";
const { server, url } = await serve(path.resolve("dist"));
const browser = await launch(chromium);
const out = {};
for (const [name, vp] of [["desktop-1080p", { width: 1920, height: 1080 }], ["deck-1280x800", { width: 1280, height: 800 }]]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto(url);
  await page.waitForFunction(() => window.__dev?.state().mode === "title");
  const sim = await page.evaluate(() => {
    const d = window.__dev; d.start({ seed: 5, act: 5, god: true }); d.app.devSetAct(5);
    const w = d.world(); w.spawnTimer = 1e9;
    // 24 formations, 400 bodies: the LOCKED peak.
    for (let f = 0; f < 24; f++) {
      const lat = -60 + (f % 6) * 24, lon = f * 15;
      for (let i = 0; i < (f < 16 ? 17 : 16); i++) d.spawn("nibbler", lat + (i % 4) * 3, lon + Math.floor(i / 4) * 3, 11 + (i % 3));
    }
    for (const t of w.threats) t.speed = 0.15;
    const ids = []; for (const [la, lo] of [[0,0],[0,60],[0,120],[0,180],[0,240],[0,300],[40,30],[-40,90],[40,150],[-40,210]]) ids.push(d.placeWard("fork", la, lo, 0));
    w.overflow.charge = 100; w.spells.push("lance", "nova");
    const t0 = performance.now(); for (let i = 0; i < 300; i++) { const st = performance.now(); } return { bodies: w.threats.filter((t) => t.alive).length, ms: performance.now() - t0 };
  });
  await page.evaluate(() => { const d = window.__dev; d.world().overflow.charge = 100; d.app.world.events.length = 0; d.resetFrames(); });
  await page.keyboard.press("KeyF");
  await page.waitForTimeout(6000);
  const fs_ = await page.evaluate(() => ({ ...window.__dev.frameStats(), bodies: window.__dev.state().threats, formations: window.__dev.state().formations }));
  // Pure sim cost per step at peak (CPU), independent of GL.
  const simCost = await page.evaluate(() => { const d = window.__dev; const t0 = performance.now(); d.advance(120); return (performance.now() - t0) / 120; });
  out[name] = { ...fs_, simStepMs: +simCost.toFixed(3), start: sim };
  console.log(name, JSON.stringify(out[name]));
  await page.close();
}
fs.mkdirSync("verification", { recursive: true });
fs.writeFileSync("verification/perf.json", JSON.stringify({ note: "SwiftShader (CPU) rendering; pessimistic. p50/p95 = CPU frame time of tick() incl. GL submission.", targets: { desktopMs: 16.6, deckMs: 25 }, ...out }, null, 2));
await browser.close(); server.close();
