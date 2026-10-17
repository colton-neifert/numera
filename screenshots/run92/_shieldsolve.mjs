import { boot } from "../run55/_lib.mjs";
// CharLab block pose: which way does the raised shield face, and what local rotation would face it straight ahead?
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await L(() => { window.__gameTest.live().viewerAnim = "block"; });
await page.waitForTimeout(2500);
console.log(JSON.stringify(await L(() => {
  const sc = window.__viewScene; const g = sc.getObjectByName("heroShieldUp"); const torso = sc.getObjectByName("heroTorso");
  const root = torso.parent; root.updateWorldMatrix(true, true);
  const Q = root.quaternion.constructor, V = torso.position.constructor, E = g.rotation.constructor;
  const qr = new Q(); root.getWorldQuaternion(qr); const qp = new Q(); g.parent.getWorldQuaternion(qp);
  const rel = qr.clone().invert().multiply(qp); // parent in root frame
  const qg = new Q(); g.getWorldQuaternion(qg); const face = new V(0, 0, 1).applyQuaternion(qr.clone().invert().multiply(qg)).multiplyScalar(Math.sign(g.scale.z));
  // Wanted: shield face (+z local, no mirror) toward root -z, tilted 0.25 rad top-back, turned 0.3 rad outward to the left.
  const want = new Q().setFromEuler(new E(-0.25, Math.PI + 0.3, 0, "YXZ"));
  const loc = rel.clone().invert().multiply(want); const e = new E().setFromQuaternion(loc, "XYZ");
  return { faceNow: face.toArray().map((n) => +n.toFixed(2)), solve: [e.x, e.y, e.z].map((n) => +n.toFixed(3)), visible: g.visible };
})));
await browser.close();
