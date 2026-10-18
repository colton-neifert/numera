// Run 115: enemy attack telegraphs. Per kind: the hero stands still (not god) 3.5 m from a spawn; per frame playT,
// tell/growl/claw/ouch/spit sound counts and foe shots; a frame strip from a side camera every 2 frames.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const KINDS = [["grayfang", -92, -130], ["boglizard", -116, -156], ["grovelizard", -51, 52]].filter((k) => !process.env.ONLY || k[0] === process.env.ONLY);
const { browser, page, L, errors } = await boot("high", { width: 480, height: 360 });
await L(async () => { window.__gameTest.set({ hasSword: true }); const l = window.__gameTest.live(); l.day = 0.4; });
const all = {};
for (const [name, fx, fz] of KINDS) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.god = false; l.warpTo = { x: x + 3.5, z }; }, [fx, fz]);
  await page.waitForTimeout(4000);
  const r = await L(async ([fx, fz]) => {
    const st = window.__three, s = st.scene, l = window.__gameTest.live(); const raf = () => new Promise((r) => requestAnimationFrame(r));
    const shot = () => { const cam = st.camera.clone(); cam.position.set(l.x + 0.5, l.y + 2.2, l.z + 6.5); cam.lookAt((l.x + fx) / 2 - 0.6, l.y + 0.7, l.z); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); return st.gl.domElement.toDataURL("image/jpeg", 0.8); };
    const K = ["tell", "growl", "claw", "ouch", "hiss", "thud"]; const c0 = { ...(window.__sfxCount || {}) };
    const log = [], frames = []; let hp0 = window.__gameTest.get().hp;
    for (let i = 0; i < 90; i++) { l.speed = 0; await raf(); const c = window.__sfxCount || {};
      log.push([+l.playT.toFixed(2), K.map((k) => (c[k] || 0) - (c0[k] || 0)).join(""), (l.foeShots || []).length, window.__gameTest.get().hp]);
      if (i % 2 === 0 && frames.length < 40) frames.push([i, shot()]); }
    return { log, frames };
  }, [fx, fz]);
  r.frames.forEach(([i, u]) => fs.writeFileSync(`screenshots/run115/${TAG}-tell-${name}-${String(i).padStart(2, "0")}.jpg`, Buffer.from(u.split(",")[1], "base64")));
  all[name] = r.log;
  console.log(name, "K=tell,growl,claw,ouch,hiss,thud", JSON.stringify(r.log));
  await L(() => { window.__gameTest.live().god = true; });
}
fs.writeFileSync(`screenshots/run115/${TAG}-tell.json`, JSON.stringify(all));
console.log("errors", errors.slice(0, 3));
await browser.close();
