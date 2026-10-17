import { boot } from "../run55/_lib.mjs";
// CharLab: for each pose, where do the hands, feet and nose point in the hero's root frame (front = the nose side)?
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
const anims = (process.env.ANIMS || "idle,talk,walk,item,block,ride,swing").split(",");
for (const a of anims) {
  await L((a) => { const l = window.__gameTest.live(); l.viewerAnim = a; l.viewerYaw = 0; }, a);
  await page.waitForTimeout(2500);
  const r = await L(() => {
    const sc = window.__viewScene; const torso = sc.getObjectByName("heroTorso"); const head = sc.getObjectByName("heroHead");
    let root = torso; while (root.parent && root.parent.type !== "Scene") root = root.parent;
    root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert();
    const V = torso.position.constructor; const P = (o, v = new V()) => o.localToWorld(v.clone()).applyMatrix4(inv);
    const f = (v) => v.toArray().map((n) => +n.toFixed(2));
    const out = {};
    const hc = P(head), hf = P(head, new V(0, 0, -0.3)); out.noseDirZ = +(hf.z - hc.z).toFixed(2);
    for (const [nm, fn, x] of [["heroArmL", "heroForeL", 0.006], ["heroArmR", "heroForeR", -0.006]]) { const s = P(sc.getObjectByName(nm)), h = P(sc.getObjectByName(fn), new V(x, -0.262, 0.035)); out[nm + "_hand"] = f(h.sub(s)); }
    for (const nm of ["heroLegL", "heroLegR"]) { const leg = sc.getObjectByName(nm); const s = P(leg); let far = s, d = 0; leg.traverse((o) => { if (o.isMesh && o.visible) { const p = P(o); const dd = p.distanceTo(s); if (dd > d) { d = dd; far = p; } } }); out[nm + "_foot"] = f(far.sub(s)); }
    return out;
  });
  console.log(a, JSON.stringify(r));
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
