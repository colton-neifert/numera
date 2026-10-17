import { boot } from "../run55/_lib.mjs";
// CharLab: does the knee bend forward (toward the face, -z) or backward? Samples a few frames of each anim and
// reports the knee's offset from the hip-ankle line along the facing direction (+ = knee in front, right).
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.live().charView = true; });
for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); if (await L(() => Boolean(window.__viewScene))) break; }
for (const a of (process.env.ANIMS || "walk,run,jump,land").split(",")) {
  await L((a) => { window.__gameTest.live().viewerAnim = a; }, a);
  await page.waitForTimeout(1500);
  const rows = [];
  for (let k = 0; k < 6; k++) {
    rows.push(await L(() => {
      const sc = window.__viewScene; const head = sc.getObjectByName("heroHead"); const V = head.position.constructor;
      const hc = head.localToWorld(new V()), hf = head.localToWorld(new V(0, 0, -1)); const fwd = hf.sub(hc).setY(0).normalize();
      const out = [];
      for (const nm of ["heroLegL", "heroLegR"]) {
        const leg = sc.getObjectByName(nm); let shin = null; leg.traverse((o) => { if (!shin && o !== leg && o.type === "Group" && o.position.y < -0.15) shin = o; });
        const hip = leg.localToWorld(new V()), knee = shin.localToWorld(new V()), ank = shin.localToWorld(new V(0, -0.3, -0.02));
        const t = Math.max(0, Math.min(1, knee.clone().sub(hip).dot(ank.clone().sub(hip)) / ank.clone().sub(hip).lengthSq()));
        const onLine = hip.clone().lerp(ank, t);
        out.push(+knee.clone().sub(onLine).dot(fwd).toFixed(3));
      }
      return out;
    }));
    await page.waitForTimeout(350);
  }
  console.log(a, JSON.stringify(rows));
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
