import { boot } from "../run55/_lib.mjs";
// In game at Oakstead: pin each hero pose, measure where the hands go (front = nose side), and shoot it from the side and front.
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
const poses = { faint: { passedOut: true, wakeT: 1 }, shield: { shieldUp: true }, idle: {}, sit: { sit: true }, chest: { chestOpen: { t: 0.26 } }, chestlift: { chestOpen: { t: 0.6 } }, door: { doorUse: { dir: "in", t: 0.5 } }, flute: { ocarina: true }, push: { pushBrace: true } };
const which = (process.env.POSES || Object.keys(poses).join(",")).split(",");
for (const name of which) {
  await L((pins) => { const l = window.__gameTest.live(); for (const k of ["sit", "chestOpen", "doorUse", "ocarina", "pushBrace", "passedOut", "wakeT", "shieldUp"]) Object.defineProperty(l, k, { configurable: true, get: () => (k in pins ? pins[k] : k === "wakeT" ? 0 : k === "sit" || k === "ocarina" || k === "pushBrace" || k === "passedOut" || k === "shieldUp" ? false : null), set: () => {} }); }, poses[name]);
  await page.waitForTimeout(1500);
  const r = await L(() => {
    const sc = window.__scene; const torso = sc.getObjectByName("heroTorso"); const head = sc.getObjectByName("heroHead");
    let root = torso; while (root.parent && root.parent.type !== "Scene" && !root.parent.isScene) root = root.parent;
    root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert();
    const V = torso.position.constructor; const P = (o, v = new V()) => o.localToWorld(v.clone()).applyMatrix4(inv);
    const f = (v) => v.toArray().map((n) => +n.toFixed(2));
    const hc = P(head), hf = P(head, new V(0, 0, -0.3)); const out = { noseZ: +(hf.z - hc.z).toFixed(2), headTopZ: +(P(head, new V(0, 0.4, 0)).z - P(torso).z).toFixed(2) };
    for (const [nm, fn, x] of [["heroArmL", "heroForeL", 0.006], ["heroArmR", "heroForeR", -0.006]]) { const s = P(sc.getObjectByName(nm)), h = P(sc.getObjectByName(fn), new V(x, -0.262, 0.035)); out[nm] = f(h.sub(s)); }
    return out;
  });
  console.log(name, JSON.stringify(r));
  for (const [n, a] of [["side", Math.PI / 2], ["front", 0.35]]) {
    await L((a) => { const l = window.__gameTest.live(); const ang = l.yaw + a; l.shotCam = { x: l.x - Math.sin(ang) * 3, y: l.y + 1.4, z: l.z - Math.cos(ang) * 3, lx: l.x, ly: l.y + 0.9, lz: l.z }; }, a);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `screenshots/run92/${tag}-game-${name}-${n}.png`, clip: { x: 262, y: 84, width: 500, height: 600 }, timeout: 120000 });
  }
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
