import { boot } from "../run55/_lib.mjs";
// Forced talk (live props pinned) on three villagers, front view, to check both arms gesture.
const { browser, page, L } = await boot("high", { width: 1024, height: 768 }, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(15000);
for (const [who, line] of [["tallow", "Hooray!! You fixed the bridge!"], ["ash", "Wolves in the woods. I am scared."], ["rook", "Hooray!! We won!"]]) {
  await L(([id, line]) => { const l = window.__gameTest.live(); for (const [k, v] of [["talkNpc", id], ["talking", true], ["talkLine", line]]) Object.defineProperty(l, k, { configurable: true, get: () => v, set: () => {} }); }, [who, line]);
  await page.waitForTimeout(1200);
  const arms = await L((who) => { const o = window.__scene.getObjectByName("npc-" + who); const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); const q = new V(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new o.quaternion.constructor())); window.__gameTest.live().shotCam = { x: p.x - q.x * 2.4, y: p.y + 1.2, z: p.z - q.z * 2.4, lx: p.x, ly: p.y + 0.8, lz: p.z }; const out = []; o.traverse((c) => { if (c.type === "Group" && Math.abs(Math.abs(c.position.x) - 0.285) < 0.002 && Math.abs(c.position.y - 0.41) < 0.002) out.push(`${c.position.x > 0 ? "R" : "L"} ${c.rotation.x.toFixed(2)},${c.rotation.y.toFixed(2)},${c.rotation.z.toFixed(2)}`); }); return out.join(" "); }, who);
  await page.waitForTimeout(1300);
  console.log(who, arms);
  await page.screenshot({ path: `screenshots/run74/both-${who}.png`, clip: { x: 262, y: 60, width: 500, height: 640 } });
}
await browser.close();
