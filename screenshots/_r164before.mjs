// Brief 20 phase 7 QA (before): the Fire Temple's last room as it was (jewel on a plinth, no boss).
import { chromium } from "playwright";
const OUT = process.env.OUT || "screenshots/run164";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, hasBombs: true, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(4000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
const z9 = 16 - 9 * 64;
for (let k = 0; k < 2; k++) { await L((z) => { window.__gameTest.live().warpTo = { x: 0, z: z + 26 }; }, z9); await p.waitForTimeout(1500); }
await L((z) => window.__controlsTest.setShot({ x: 6, y: 7, z: z + 36, lx: 0, ly: 1, lz: z + 8 }), z9);
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p7-before-room9.png` });
console.log("errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
