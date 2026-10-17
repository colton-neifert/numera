import { boot } from "../run55/_lib.mjs";
const vp = process.env.VP === "ipad" ? { width: 1024, height: 768 } : { width: 1280, height: 800 };
const { browser, page, errors, L } = await boot("high", vp, process.env.VP === "ipad");
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(14000);
// 1. Find a cluster of 3+ villagers and frame them.
const grp = await L(() => {
  const V = window.__scene.position.constructor; const ns = [];
  window.__scene.traverse((o) => { if (/^npc-/.test(o.name) && !/shop|stall|keep/.test(o.name) && o.visible) ns.push({ n: o.name, p: o.getWorldPosition(new V()) }); });
  let best = null;
  for (const a of ns) { const near = ns.filter((b) => Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) < 6); if (!best || near.length > best.length) best = near; }
  window.__grp = best.map((b) => b.n);
  return best.map((b) => `${b.n} ${b.p.x.toFixed(1)},${b.p.z.toFixed(1)}`);
});
console.log("group", grp);
const sig = () => L(() => window.__grp.map((n) => { const o = window.__scene.getObjectByName(n); let s = 0; o.traverse((c) => { if (c.type === "Group") s += c.rotation.x * 1 + c.rotation.z * 0.7; }); return +s.toFixed(3); }));
await L(() => { const V = window.__scene.position.constructor; const c = new V(); const ps = window.__grp.map((n) => window.__scene.getObjectByName(n).getWorldPosition(new V())); ps.forEach((p) => c.add(p)); c.divideScalar(ps.length); window.__gameTest.live().shotCam = { x: c.x + 1.5, y: c.y + 2.2, z: c.z + 6.2, lx: c.x, ly: c.y + 0.9, lz: c.z }; });
await page.waitForTimeout(2500);
if (!process.env.NOIDLE) {
const s0 = await sig(); await page.screenshot({ path: `screenshots/run71/idle-group-t0-${process.env.VP || "desk"}.png` });
await page.waitForTimeout(1000);
const s1 = await sig(); await page.screenshot({ path: `screenshots/run71/idle-group-t1-${process.env.VP || "desk"}.png` });
console.log("pose sig t0", s0, "t1", s1, "delta", s0.map((v, i) => +(s1[i] - v).toFixed(3)));
}
if (process.env.TALK) {
  // 2. Make the nearest standing villager talk with lines of each gesture kind.
  const id = await L(() => window.__grp[0].slice(4));
  const lines = [["explain", "Bread is two coins, and milk is three."], ["chest", "I miss my old dog. He was lost in the snow."], ["open", "Hooray!! You fixed the bridge!"], ["point", "The cave is north of the pond."], ["clasp", "Wolves in the woods. I am scared."], ["yes", "Yes, that is right."]];
  for (const [k, line] of lines.filter(([k]) => !process.env.KINDS || process.env.KINDS.split(",").includes(k))) {
    await L(([id, line]) => { const l = window.__gameTest.live(); for (const [k, v] of [["talkNpc", id], ["talking", true], ["talkLine", line]]) Object.defineProperty(l, k, { configurable: true, get: () => v, set: () => {} }); }, [id, line]);
    await L((n) => { const o = window.__scene.getObjectByName(n); const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); const q = new V(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new o.quaternion.constructor())); window.__gameTest.live().shotCam = { x: p.x - q.x * 2.4 + q.z * 1.0, y: p.y + 1.3, z: p.z - q.z * 2.4 - q.x * 1.0, lx: p.x, ly: p.y + 0.85, lz: p.z }; }, "npc-" + id);
    for (const [i, w] of (process.env.NOIDLE ? [[0, 900]] : [[0, 300], [1, 700]])) { await page.waitForTimeout(w); await page.screenshot({ path: `screenshots/run71/talk-${k}-${i}-${process.env.VP || "desk"}.png`, clip: { x: vp.width / 2 - 260, y: 40, width: 520, height: vp.height - 80 } }); }
    
  }
  console.log("talker", id);
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
