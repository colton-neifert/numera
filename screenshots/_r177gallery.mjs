// Run 177 COMPENDIUM gallery: a 3/4-front close-up of each species (like its card on Payton's sheet).
// Usage: node screenshots/_r177gallery.mjs <outdir> sp1,sp2,...
import { boot } from "./_r23lib.mjs";
import fs from "fs";
const OUT = process.argv[2];
const ONLY = process.argv[3].split(",");
fs.mkdirSync(OUT, { recursive: true });
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const ready = async () => {
  await page.waitForFunction(() => Boolean(window.__gameTest && window.__compendium), null, { timeout: 240000 });
  await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; });
};
await ready();
const H = { tuskrump: 1.3, grubgob: 1.8, snapvine: 1.8, hogbrute: 2.4, rattlebones: 2.0, flitwing: 0.9, frostwing: 0.9, cinderwing: 0.9, rookbeak: 0.9, needlewasp: 0.9 };
for (const sp of ONLY) {
  for (let tries = 0; tries < 3; tries++) {
    try {
      const f0 = await L((sp) => { const [s0, id] = sp.split("@"); const L = window.__compendium.list.find((L) => (id ? L.foe.id === id : L.foe.sp === s0)); return L ? { id: L.foe.id, x: L.foe.homeX, z: L.foe.homeZ } : null; }, sp);
      if (!f0) { console.log("missing", sp); break; }
      await L((f) => { const l = window.__gameTest.live(); l.shotCam = null; l.warpTo = { x: f.x + 34, z: f.z }; }, f0);
      await page.waitForTimeout(3500);
      const h = H[sp.split("@")[0]] ?? 1.2;
      for (let k = 0; k < 3; k++) {
        await L(([id, h]) => {
          const L = window.__compendium.list.find((L) => L.foe.id === id); const f = L.foe; const l = window.__gameTest.live();
          Object.assign(f, { st: "idle", t: 99, noticed: false }); if (f.hp <= 0) f.hp = 3; // hold still, facing its own way
          const g = window.__three.scene.getObjectByName(`foe-${id}`); const gy = g ? g.position.y : 0;
          const a = f.yaw + 0.75, dist = 1.4 + h * 1.5;
          l.shotCam = { x: f.x + Math.sin(a) * dist, y: gy + h * 0.75 + 0.25, z: f.z + Math.cos(a) * dist, lx: f.x, ly: gy + h * 0.45, lz: f.z };
        }, [f0.id, h]);
        await page.waitForTimeout(500);
      }
      await page.screenshot({ path: `${OUT}/${sp.split("@")[0]}-front.png` });
      console.log("ok", sp);
      break;
    } catch (e) { console.log("retry", sp, String(e).slice(0, 100)); await ready(); }
  }
}
await browser.close();
