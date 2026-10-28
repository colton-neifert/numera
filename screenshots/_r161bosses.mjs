// Run 161 BRIEF20: render the three boss concept models (screenshots/run161/boss-lab) to PNGs.
// Serve the repo root statically first: python3 -m http.server 8765 (from the repo root). Then: node screenshots/_r161bosses.mjs
import { chromium } from "playwright";
const OUT = "screenshots/run161";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
p.setDefaultTimeout(240000);
const cdp = await p.context().newCDPSession(p); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
for (const boss of (process.env.ONLY || "wolf,serpent,mantis").split(",")) {
  await p.goto(`http://127.0.0.1:8765/screenshots/run161/boss-lab/index.html?boss=${boss}`);
  await p.waitForFunction(() => window.__done === true);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/boss-${boss}.png` });
  console.log("shot", boss);
}
console.log(errs.length ? errs.join("\n") : "0 console errors");
await b.close();
