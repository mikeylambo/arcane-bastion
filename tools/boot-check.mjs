// Headless boot: the built game loads, reaches the title, starts a run, plays with the bot, zero console errors.
import path from "node:path";
import { serve, launch, chromium } from "./serve.mjs";

const root = path.resolve("dist");
const { server, url } = await serve(root);
const browser = await launch(chromium);
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(url);
await page.waitForFunction(() => window.__dev?.state().mode === "title", null, { timeout: 30000 });
await page.evaluate(() => { window.__dev.start({ seed: 7 }); window.__dev.bot(true); });
await page.waitForTimeout(6000);
const st = await page.evaluate(() => window.__dev.state());
await browser.close(); server.close();
if (st.sim !== "play" && st.sim !== "draft") errors.push(`run did not start: ${JSON.stringify(st)}`);
if (st.errors) errors.push(`${st.errors} runtime errors in the loop`);
if (errors.length) { console.error("BOOT FAILED\n" + errors.join("\n")); process.exit(1); }
console.log(`boot ok · frame ${st.frame} · act ${st.act} · threats ${st.threats} · kills ${st.kills}`);
