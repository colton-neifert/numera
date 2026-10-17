import { boot } from "../run55/_lib.mjs";
const { browser, page, L } = await boot("low", { width: 800, height: 600 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await page.waitForTimeout(1500);
console.log(JSON.stringify(await L(() => {
  const S = window.__viewScene; const head = S.getObjectByName("heroHead"); const hair = S.getObjectByName("heroHair"); const torso = head.parent;
  torso.updateMatrixWorld(true); const inv = torso.matrixWorld.clone().invert(); const V = S.position.constructor;
  const scan = (root, skip) => { let maxY = -9, minY = 9, front = -9, atTop = null; root.traverse((o) => { if (!o.isMesh || (skip && skip(o))) return; const p = o.geometry?.attributes?.position; if (!p) return; const v = new V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.y > maxY) { maxY = v.y; atTop = [+v.x.toFixed(3), +v.z.toFixed(3)]; } minY = Math.min(minY, v.y); front = Math.max(front, v.z); } }); return { maxY: +maxY.toFixed(3), minY: +minY.toFixed(3), maxZ: +front.toFixed(3), atTop }; };
  const inHair = (o) => { for (let q = o; q; q = q.parent) if (q === hair) return true; return false; };
  // hair height above the skull near x=0.08..0.14 (bloom) and x=0 (leaf), in torso space
  const col = (x0, x1) => { let m = -9; hair.traverse((o) => { if (!o.isMesh) return; const p = o.geometry?.attributes?.position; if (!p) return; const v = new V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.x > x0 && v.x < x1 && v.y > m) m = v.y; } }); return +m.toFixed(3); };
  return { hair: scan(hair), skull: scan(head, inHair), hairTopAtX0: col(-0.05, 0.05), hairTopAtX010: col(0.05, 0.15) };
})));
await browser.close();
