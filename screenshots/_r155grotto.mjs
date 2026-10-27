import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const shot = (n) => page.screenshot({ path: `screenshots/run155/grotto-${n}.png` });
const go = async (x, z) => { for (let k = 0; k < 2; k++) { await L(([x, z]) => { const l = window.__gameTest.live(); l.shotCam = null; l.warpTo = { x, z }; }, [x, z]); await page.waitForTimeout(1500); } };
const st = () => L(() => { const l = window.__gameTest.live(); const g = window.__gameTest.store(); return { realm: l.realm, idx: l.grottoIdx, x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(2), hp: g.hp, coins: g.coins, b: g.quests?.bottleIn, rv: !!l.reviver, listen: l.listen }; });
const rocks = [[-96, -84], [70, -108], [-64.2, 8.4]];
// 1. The three tells, from the play camera's height.
for (let i = 0; i < 3; i++) {
  const [x, z] = rocks[i];
  await go(x + 5, z + 5);
  await L(([x, z]) => { const l0 = window.__gameTest.live().y; window.__gameTest.live().shotCam = { x: x + 4.2, y: l0 + 3.2, z: z + 4.2, lx: x, ly: l0 + 0.6, lz: z }; }, [x, z]);
  await page.waitForTimeout(3000);
  await shot(`tell${i}`);
}
// 2. Blow rock 0 open, look into the black hole, then step in and fall.
async function dropInto(i) {
  const [x, z] = rocks[i];
  await go(x + 4, z + 4);
  await L((k) => window.__gameTest.store().discover(`rk:${k}`), `${rocks[i][0].toFixed(1)},${rocks[i][1].toFixed(1)}`);
  await page.waitForTimeout(1500);
  await L(([x, z]) => { const l0 = window.__gameTest.live().y; window.__gameTest.live().shotCam = { x: x + 3.4, y: l0 + 3.4, z: z + 3.4, lx: x, ly: l0 - 0.5, lz: z }; }, [x, z]);
  await page.waitForTimeout(2500);
  if (i === 0) await shot("hole");
  await L(() => { window.__gameTest.live().shotCam = null; });
  await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x + 0.3; l.z = z + 0.3; }, [x, z]);
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(350);
    const s = await st();
    if (i === 0 && (k === 0 || k === 2)) await shot(`fall${k}`);
    if (s.realm === "grotto" && k > 3) break;
  }
  await page.waitForTimeout(3000);
  console.log("in", i, JSON.stringify(await st()));
}
await dropInto(0);
await L(() => { window.__gameTest.live().shotCam = { x: 3600 + 4.5, y: 5.13 + 2.6, z: 3600 - 3.5, lx: 3600, ly: 5.13 + 2, lz: 3605 }; });
await page.waitForTimeout(3000);
await shot("pile");
await L(() => { const l = window.__gameTest.live(); l.shotCam = null; window.__gameTest.set({ hp: 2 }); l.x = 3600; l.z = 3602.2; });
await page.waitForTimeout(900);
await L(() => { window.__gameTest.live().shotCam = { x: 3600 + 4.5, y: 5.13 + 2.6, z: 3600 - 3.5, lx: 3600, ly: 5.13 + 1, lz: 3604 }; });
await shot("spill0");
await page.waitForTimeout(2500);
await shot("spill1");
console.log("pile", JSON.stringify(await st()));
// Out by the beam.
await L(() => { const l = window.__gameTest.live(); l.shotCam = null; l.x = 3600; l.z = 3600 - 3.2; });
await page.waitForTimeout(4000);
console.log("out", JSON.stringify(await st()));
// 3. Empty cave (rock 2).
await dropInto(2);
await L(() => { window.__gameTest.live().shotCam = { x: 3600 + 4.5, y: 5.13 + 2.6, z: 3600 - 3.5, lx: 3600, ly: 5.13 + 1.5, lz: 3605 }; });
await page.waitForTimeout(2500);
await shot("empty");
await L(() => { const l = window.__gameTest.live(); l.shotCam = null; l.x = 3600; l.z = 3600 - 3.2; });
await page.waitForTimeout(4000);
// 4. Wall cave (rock 1): the plug, then bombed open, the Reviver.
await dropInto(1);
await L(() => { window.__gameTest.live().shotCam = { x: 3600 + 3.5, y: 5.13 + 2.2, z: 3600 + 1, lx: 3600, ly: 5.13 + 1.5, lz: 3607.7 }; });
await page.waitForTimeout(2500);
await page.waitForTimeout(3000); await shot("wall");
// A real bomb at the wall's foot (the game's own fuse and blast).
await L(() => { const l = window.__gameTest.live(); l.x = 3600; l.z = 3603; l.shotCam = null; l.bombs.push({ x: 3600, y: 0.3, z: 3607, vx: 0, vy: 0, vz: 0, fuse: 0.3, boom: false, spin: 0, bounce: 0 }); });
await page.waitForTimeout(5000);
console.log("after bomb", JSON.stringify(await st()), await L(() => Object.keys(window.__gameTest.store().quests).filter((k) => k.startsWith("gw:"))));
await L(() => { window.__gameTest.live().shotCam = { x: 3600 + 1.0, y: 5.13 + 1.8, z: 3600 + 5.2, lx: 3600, ly: 5.13 + 1.2, lz: 3609.6 }; });
await page.waitForTimeout(3000);
await shot("reviver");
// Bottle it.
await L(() => { const l = window.__gameTest.live(); l.shotCam = null; l.x = 3600; l.z = 3607.6; window.__gameTest.set({ hp: 3 }); });
await page.waitForTimeout(1500);
console.log("near", JSON.stringify(await st()));
await L(() => window.__gameTest.bottle());
await page.waitForTimeout(800);
console.log("bottled", JSON.stringify(await st()));
// Fall with the Reviver bottled: it lifts him.
await L(() => { window.__gameTest.set({ hp: 1 }); window.__gameTest.store().hurtField(4, true); });
for (const [k, w] of [["revive0", 900], ["revive1", 700]]) { await page.waitForTimeout(w); await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 3, y: l.y + 2.4, z: l.z - 3, lx: l.x, ly: l.y + 1.4, lz: l.z }; }); await shot(k); }
await page.waitForTimeout(2500);
console.log("revived", JSON.stringify(await st()));
await browser.close();
