import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
const S = "screenshots/run70/";
const ab = async (name, wait = 1300) => {
  const res = {};
  for (const on of [false, true]) {
    await L((on) => window.__staticMerge(on), on); await page.waitForTimeout(wait);
    res[on ? "on" : "off"] = await page.evaluate(() => new Promise((r) => { const gl = window.__gl; requestAnimationFrame(() => { gl.info.autoReset = false; gl.info.reset(); requestAnimationFrame(() => { const c = gl.info.render.calls; gl.info.autoReset = true; r(c); }); }); }));
    await page.screenshot({ path: `${S}${name}-${on ? "merged" : "unmerged"}.png` });
  }
  console.log(name, "draws unmerged", res.off, "merged", res.on);
};
const H = await L(async () => { const m = await import("/src/game/world3d/house.tsx"); return Object.fromEntries(m.HOUSES.filter((h) => h.world === "meadow").map((h) => [h.id, { x: h.x, z: h.z, d: m.houseSize(h).d }])); });
// 1. Night windows on oak4 and the inn.
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.667; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(12000);
const y0 = await L(() => window.__gameTest.live().y);
for (const id of ["oak4", "inn"]) { const h = H[id]; await L((c) => { const l = window.__gameTest.live(); l.day = 0.667; l.shotCam = c; }, { x: h.x + 3, y: y0 + 3, z: h.z + h.d / 2 + 9, lx: h.x, ly: y0 + 1.8, lz: h.z }); await page.waitForTimeout(3500); await ab(`night-${id}`); }
console.log("night", await L(() => window.__gameTest.live().night));
// 2. Front-on villager close-up (daytime).
await L(() => { window.__gameTest.live().day = 0.4; });
const npc = await L(() => { const V = window.__scene.position.constructor; let best = null, bd = 1e9; window.__scene.traverse((o) => { if (/^npc-/.test(o.name) && o.visible) { const p = o.getWorldPosition(new V()); const d = Math.hypot(p.x, p.z + 104); if (d < bd) { bd = d; best = o; } } }); window.__npcPick = best; return best?.name; });
for (let k = 0; k < 2; k++) {
  await L(() => { const o = window.__npcPick; const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); const dir = o.getWorldDirection(new V()); window.__gameTest.live().shotCam = { x: p.x - dir.x * 2.0, y: p.y + 1.2, z: p.z - dir.z * 2.0, lx: p.x, ly: p.y + 0.95, lz: p.z }; });
  await page.waitForTimeout(1500);
}
await ab(`villager-${npc}`, 600);
// 3. Door open at iPad size, then two interiors.
async function enter(id) {
  const h = H[id]; const door = { x: h.x, z: h.z + h.d * 0.5 + 1.0 };
  await L((d) => { const l = window.__gameTest.live(); l.shotCam = null; l.house = null; l.warpTo = d; }, door);
  await page.waitForTimeout(4000);
  let du = null;
  for (let k = 0; k < 4 && !du; k++) {
    await L((d) => { const l = window.__gameTest.live(); l.x = d.x; l.z = d.z; l.yaw = 0; l.speed = 0; }, door);
    await page.waitForTimeout(900);
    await page.keyboard.press("KeyF");
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(700); if (await L(() => window.__gameTest.get().quiz || window.__gameTest.live().doorUse)) break; }
    if (await L(() => window.__gameTest.get().quiz)) await L(() => window.__gameTest.quiz(true));
    await page.waitForTimeout(300);
    du = await L(() => { const d = window.__gameTest.live().doorUse; if (!d) return null; let t = 1.0; Object.defineProperty(d, "t", { get: () => t, set: () => {}, configurable: true }); window.__doorRel = () => Object.defineProperty(d, "t", { value: 1.0, writable: true, configurable: true }); return d.id; });
  }
  if (!du) { console.log("no door entry for", id); return false; }
  await L((c) => { window.__gameTest.live().shotCam = c; }, { x: h.x + 1.6, y: y0 + 2.2, z: h.z + h.d / 2 + 4.2, lx: h.x - 0.5, ly: y0 + 1.3, lz: h.z + h.d / 2 });
  await page.waitForTimeout(3000);
  await ab(`door-open-${id}`);
  await L(() => { window.__doorRel?.(); window.__gameTest.live().shotCam = null; });
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(1000); if (await L(() => window.__gameTest.live().house && !window.__gameTest.live().doorUse)) break; }
  await page.waitForTimeout(3000);
  console.log("inside", await L(() => window.__gameTest.live().house));
  await ab(`interior-${id}`);
  return true;
}
await enter("oak4");
await enter("inn");
console.log("ERR", errors.slice(0, 3));
await browser.close();
