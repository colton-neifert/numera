// Run 158 b18: walk into the Market through the gatehouse, fountain camera shots, stalls, exits. OUT=dir
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run158/market18"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: +(process.env.W || 960), height: +(process.env.H || 600) } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(2500);
const L = () => p.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), realm: l.realm, name: l.realmName }; });
// stand on the bridge side of the gatehouse, then walk north into it
await p.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: 67.5 }; });
await p.waitForTimeout(4000);
await p.evaluate(() => { const l = window.__gameTest.live(); l.yaw = Math.PI; });
await p.keyboard.down("KeyW");
await p.waitForFunction(() => window.__gameTest.live().realm === "market", null, { timeout: 40000 }).catch(() => {});
await p.keyboard.up("KeyW");
console.log("after gate walk", JSON.stringify(await L()));
await p.waitForTimeout(700);
await p.screenshot({ path: `${OUT}/arrive-0.png` });
await p.keyboard.down("KeyW");
await p.waitForTimeout(1800);
await p.screenshot({ path: `${OUT}/arrive-1.png` });
await p.waitForFunction(() => { const l = window.__gameTest.live(); return Math.hypot(l.x - 5400, l.z - 5300) < 9; }, null, { timeout: 40000 }).catch(() => {});
await p.keyboard.up("KeyW");
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/plaza-a.png` });
console.log("plaza", JSON.stringify(await L()));
// walk right (east) around the fountain: fixed camera turns to follow
await p.keyboard.down("KeyD");
await p.waitForTimeout(2500);
await p.keyboard.up("KeyD");
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/plaza-b.png` });
console.log("plaza-b", JSON.stringify(await L()));
// overview from above
await p.evaluate(() => { const l = window.__gameTest.live(); window.__controlsTest.setShot({ x: 5400, y: 6 + 26, z: 5300 - 30, lx: 5400, ly: 6, lz: 5300 + 2 }); });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/overview.png` });
await p.evaluate(() => window.__controlsTest.setShot(null));
// a stall: talk at the potion stall
await p.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 5400 + 12.5, z: 5300 + 9.6 - 1.8 - 1.6 }; l.yaw = Math.PI; });
await p.waitForTimeout(3000);
await p.keyboard.down("KeyF");
await p.waitForTimeout(700);
await p.keyboard.up("KeyF");
await p.waitForTimeout(2500);
console.log("bazaar", JSON.stringify(await p.evaluate(() => window.__gameTest.live().bazaar)));
await p.screenshot({ path: `${OUT}/stall.png` });

await p.evaluate(() => { window.__gameTest.live().bazaar = null; });
await p.waitForTimeout(1000);
// north lane -> castle yard
await p.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 5400, z: 5300 + 19 }; l.yaw = Math.PI; });
await p.waitForTimeout(2500);
await p.keyboard.down("KeyW");
await p.waitForFunction(() => window.__gameTest.live().realm === "surface", null, { timeout: 30000 }).catch(() => {});
await p.keyboard.up("KeyW");
await p.waitForTimeout(1500);
console.log("north exit", JSON.stringify(await L()));
await p.screenshot({ path: `${OUT}/yard.png` });
// yard -> walk south into the gatehouse -> market north lane
await p.evaluate(() => { const l = window.__gameTest.live(); l.yaw = 0; });
await p.keyboard.down("KeyW");
await p.waitForFunction(() => window.__gameTest.live().realm === "market", null, { timeout: 30000 }).catch(() => {});
await p.keyboard.up("KeyW");
await p.waitForTimeout(1500);
console.log("yard->market", JSON.stringify(await L()));
// south lane out -> bridge
await p.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 5400, z: 5300 - 24 }; l.yaw = 0; });
await p.waitForTimeout(2500);
await p.keyboard.down("KeyS");
await p.waitForFunction(() => window.__gameTest.live().realm === "surface", null, { timeout: 30000 }).catch(() => {});
await p.keyboard.up("KeyS");
await p.waitForTimeout(1500);
console.log("south exit", JSON.stringify(await L()));
console.log("errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
