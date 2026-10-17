import { boot } from "../run55/_lib.mjs";
// In game: measure the flute ends, the hands and the mouth in torso space while playing.
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
await L(() => { const l = window.__gameTest.live(); Object.defineProperty(l, "ocarina", { configurable: true, get: () => true, set: () => {} }); });
await page.waitForTimeout(2500);
const r = await L(() => {
  const h = window.__scene; let fl = null; const out = {};
  h.traverse((o) => { const p = o.geometry && o.geometry.parameters; if (p && p.height === 0.52 && p.radiusTop === 0.018) fl = o; });
  let torso = fl.parent; while (!torso.getObjectByName("heroArmR")) torso = torso.parent; out.chain = torso.type + ":" + torso.name; torso.updateWorldMatrix(true, true);
  const inv = torso.matrixWorld.clone().invert();
  const V = fl.position.constructor;
  const loc = (o, v) => { const w = o.localToWorld(v.clone()); return w.applyMatrix4(inv).toArray().map((n) => +n.toFixed(3)); };
  out.fluteA = loc(fl, new V(0, 0.26, 0)); out.fluteB = loc(fl, new V(0, -0.26, 0));
  for (const nm of ["heroArmL", "heroArmR"]) { const a = torso.getObjectByName(nm); let lo = null; lo = []; a.traverse((o) => { if (o.isMesh && o.visible && o.material.color) lo.push([o.geometry.type, o.material.color.getHexString(), loc(o, new V())]); }); out[nm] = lo.slice(-6); }
  out.face = [];
  torso.traverse((o) => { if (!o.isMesh || !o.material || !o.material.color) return; const p = loc(o, new V()); if (Math.abs(p[0]) < 0.04 && p[1] > 0.55 && p[1] < 1.0) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b) out.face.push([o.geometry.type, o.material.color.getHexString(), p, loc(o, b.min), loc(o, b.max)]); });
  return out;
});
console.log(JSON.stringify(r, null, 1));
console.log("ERR", errors.slice(0, 3));
await browser.close();
