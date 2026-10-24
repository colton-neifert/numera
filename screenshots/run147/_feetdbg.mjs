import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("low", { width: 640, height: 480 }, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.warpTo = { x: -60, z: -100 }; });
await page.waitForTimeout(12000);
await page.mouse.click(320, 240).catch(() => {});
const snap = (label) => L(async (label) => {
  const F = await import("/src/game/world3d/field.ts");
  const scene = window.__scene, l = window.__gameTest.live();
  const legs = ["heroLegL", "heroLegR"].map((n) => scene.getObjectByName(n));
  const v = legs[0].position.clone(); const rows = [];
  legs.forEach((g, k) => { g.updateWorldMatrix(true, true); g.traverseVisible((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; let m = Infinity, mx=0,mz=0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < m) { m = v.y; mx=v.x; mz=v.z; } } rows.push([k, o.name || o.geometry.type, +(m - l.y).toFixed(3), +(m - F.heightAt(mx, mz)).toFixed(3)]); }); });
  let root = legs[0]; while (root.parent && root.parent !== scene) root = root.parent;
  const hr = legs[0].parent.parent; return { label, hrY: +hr.position.y.toFixed(3), slY: +hr.parent.position.y.toFixed(3), sc: +hr.parent.parent.scale.y.toFixed(3), ly: +l.y.toFixed(3), hAt: +F.heightAt(l.x, l.z).toFixed(3), vy: l.vy, rootY: +root.position.y.toFixed(3), legRot: legs.map((g) => +g.rotation.x.toFixed(2)), rows };
}, label);
console.log(JSON.stringify(await snap("stand")));
await page.keyboard.down("ArrowUp");
for (let i = 0; i < 4; i++) { await page.waitForTimeout(120); console.log(JSON.stringify(await snap("walk" + i))); await page.screenshot({ path: `feet-walk${i}.png` }); }
await page.keyboard.up("ArrowUp"); await page.waitForTimeout(600);
await page.keyboard.press("Space"); await page.waitForTimeout(1400);
console.log(JSON.stringify(await snap("land"))); await page.screenshot({ path: "feet-land.png" });
console.log("errors", errors.length); await browser.close();
