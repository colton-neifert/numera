import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L, errors } = await boot("low", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
await L(() => { window.__gameTest.set({ hasSword: true, holding: "sword" }); const l = window.__gameTest.live(); l.hasSword = true; l.holding = "sword"; l.god = true; });
await W(1500);
const foes = await L(() => Object.entries(window.__gameTest.live().foeTrack).map(([id, p]) => [id, p.x, p.z]));
console.log("foes", foes.length, JSON.stringify(foes.slice(0, 3)));
const id = "meadow-e17"; await L(() => { window.__gameTest.live().warpTo = { x: 50, z: -46 }; }); await W(5000); const { x: fx, z: fz } = await L(() => window.__gameTest.live().foeTrack["meadow-e17"]);
await L(([fx, fz]) => { window.__gameTest.live().warpTo = { x: fx + 1.6, z: fz }; }, [fx, fz]); await W(5000);
for (const blade of ["steel", "fire"]) {
await L((b) => { window.__gameTest.live().blade = b; }, blade);
{ for (let rep = 0; rep < 2; rep++) {
    await L((id) => { const l = window.__gameTest.live(); const p = l.foeTrack[id]; l.x = p.x + 1.4; l.z = p.z; l.yaw = Math.PI / 2; l.itemsAway = false; l.foeHp[id] = 50; l.foeHitT[id] = -99; }, id);
    await page.keyboard.down("KeyV"); await W(120); await page.keyboard.up("KeyV");
    for (let k = 0; k < 5; k++) { await W(80); const d = await L((id) => { const l = window.__gameTest.live(); const p = l.foeTrack[id]; return [l.swinging, +l.swingU.toFixed(2), JSON.stringify(l.slash), +(l.x - p.x).toFixed(2), +(l.z - p.z).toFixed(2), l.foeHp[id]]; }, id);  }
    await W(700); }
  console.log(blade, "normal hp 50 ->", await L((id) => window.__gameTest.live().foeHp[id], id)); }
for (const lvl of [1, 2, 3]) {
  const tgt = await L((id) => { const l = window.__gameTest.live(); const p = l.foeTrack[id]; l.x = p.x + 1.4; l.z = p.z; l.yaw = Math.atan2(1.4, 0); l.itemsAway = false; l.foeHp[id] = 50; l.foeHitT[id] = -99; return p; }, id);
  await page.keyboard.down("KeyV");
  for (let i = 0; i < 80; i++) { await W(100); const c = await L(() => window.__gameTest.live().chargeLvl); if (c === lvl) break; }
  await L((id) => { const l = window.__gameTest.live(); const p = l.foeTrack[id]; l.x = p.x + 1.4; l.z = p.z; l.foeHp[id] = 50; l.foeHitT[id] = -99; }, id);
  await page.keyboard.up("KeyV"); await W(250);
  if (lvl === 3) await page.screenshot({ path: "/workspace/numera/screenshots/run152/spin-l3.jpg", quality: 75 });
  await W(1800);
  console.log(blade, "lvl", lvl, "hp 50 ->", await L((id) => window.__gameTest.live().foeHp[id], id), "spinLvl", await L(() => window.__gameTest.live().spinLvl));
  await W(1000);
}
}
console.log(errors.slice(0, 3).join("\n")); await browser.close();
