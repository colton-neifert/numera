// node screenshots/run147/_npcfeet.mjs TAG — Run 147y: villagers' lowest sole vs the ground under it (on-terrain only).
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "npc";
const { browser, page, errors, L } = await boot("low", { width: 640, height: 480 }, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.warpTo = { x: -40, z: -82 }; });
await page.waitForTimeout(15000);
const r = await L(async () => {
  const F = await import("/src/game/world3d/field.ts");
  const s = window.__scene; const out = []; const v = s.position.clone();
  const L_ = []; s.traverse((o) => { if (o.name === "npcLegL") L_.push(o); });
  for (const legL of L_) {
    const body = legL.parent; const legR = body.children.find((c) => c.name === "npcLegR");
    let vis = true; for (let p = legL; p; p = p.parent) if (!p.visible) vis = false; if (!vis) continue;
    let m = Infinity, mx = 0, mz = 0;
    for (const g of [legL, legR]) { g.updateWorldMatrix(true, true); g.traverseVisible((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); if (v.y < m) { m = v.y; mx = v.x; mz = v.z; } } }); }
    const root = body.parent; const rw = root.getWorldPosition(v.clone());
    const onT = Math.abs(rw.y - F.heightAt(rw.x, rw.z)) < 0.08;
    out.push({ gap: +(m - F.heightAt(mx, mz)).toFixed(3), onT, by: +body.position.y.toFixed(3), d: +Math.hypot(rw.x + 40, rw.z + 82).toFixed(0) });
  }
  return out;
});
const on = r.filter((x) => x.onT).map((x) => x.gap).sort((a, b) => a - b);
console.log(tag, "n", r.length, "onTerrain", on.length, "min", on[0], "med", on[on.length >> 1], "max", on[on.length - 1], JSON.stringify(r.slice(0, 12)));
await browser.close();
