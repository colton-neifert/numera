import { boot } from "../run55/_lib.mjs";
// CharLab block pose: solve the raised shield's local rotation in one session (hold it, measure, repeat).
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
await L(() => { window.__gameTest.live().viewerAnim = "block"; });
await page.waitForTimeout(2500);
await page.waitForTimeout(2000);
for (let it = 0; it < 1; it++) {
  console.log(JSON.stringify(await L(() => {
    let out2; const sc = window.__viewScene; const g = sc.getObjectByName("heroShieldUp"); const torso = sc.getObjectByName("heroTorso");
    const root = torso.parent; root.updateWorldMatrix(true, true);
    const Q = root.quaternion.constructor, V = torso.position.constructor, E = g.rotation.constructor;
    const qr = new Q(); root.getWorldQuaternion(qr); const qp = new Q(); g.parent.getWorldQuaternion(qp);
    const rel = qr.clone().invert().multiply(qp);
    const qg = new Q(); g.getWorldQuaternion(qg); const face = new V(0, 0, 1).applyQuaternion(qr.clone().invert().multiply(qg));
    const want = new Q().setFromEuler(new E(-0.25, Math.PI + 0.3, 0, "YXZ"));
    const loc = rel.clone().invert().multiply(want); const e = new E().setFromQuaternion(loc, "XYZ");
    const fwdLocal = new V(0, 0, -1).applyQuaternion(rel.clone().invert()); out2 = fwdLocal.toArray().map((n) => +n.toFixed(2));
    if (false && !g.__held) { g.__held = true; g.rotation.set = function () { return this; }; }
    g.rotation.x = e.x; g.rotation.y = e.y; g.rotation.z = e.z;
    return { fwdInForearm: out2, faceNow: face.toArray().map((n) => +n.toFixed(2)), solve: [e.x, e.y, e.z].map((n) => +n.toFixed(3)), armRot: g.parent.parent.rotation.toArray().slice(0, 3).map((n) => +n.toFixed(2)) };
  })));
  await page.waitForTimeout(800);
}
await browser.close();
