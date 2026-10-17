import { boot } from "../run55/_lib.mjs";
const who = process.env.WHO || "tallow"; const SIGN = +(process.env.SIGN || 1);
const { browser, page, L } = await boot("high", { width: 800, height: 600 }, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(15000);
await L((id) => { const l = window.__gameTest.live(); for (const [k, v] of [["talkNpc", id], ["talking", true], ["talkLine", "Hooray!! You fixed the bridge!"]]) Object.defineProperty(l, k, { configurable: true, get: () => v, set: () => {} }); }, who);
await page.waitForTimeout(1500);
console.log(await L((who) => new Promise((res) => { const o = window.__scene.getObjectByName("npc-" + who); const arms = []; o.traverse((c) => { if (c.type === "Group" && Math.abs(Math.abs(c.position.x) - 0.285) < 0.002 && Math.abs(c.position.y - 0.41) < 0.002) arms.push(c); }); const out = []; let n = 0; const f = () => { out.push(arms.map((a) => `${a.position.x > 0 ? "R" : "L"} ${a.rotation.x.toFixed(2)},${a.rotation.y.toFixed(2)},${a.rotation.z.toFixed(2)}`).join(" ")); if (++n < 8) requestAnimationFrame(f); else res(out.join("\n")); }; requestAnimationFrame(f); }), who));
for (const on of [true, false]) {
  await L((on) => window.__staticMerge(on), on);
  await L(([who, SIGN]) => { const o = window.__scene.getObjectByName("npc-" + who); const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); const q = new V(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new o.quaternion.constructor())); window.__gameTest.live().shotCam = { x: p.x + q.x * SIGN * 2.6, y: p.y + 1.2, z: p.z + q.z * SIGN * 2.6, lx: p.x, ly: p.y + 0.85, lz: p.z }; }, [who, SIGN]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `screenshots/run74/dbg-${who}-s${SIGN}-merge${on ? 1 : 0}.png` });
}
await browser.close();
