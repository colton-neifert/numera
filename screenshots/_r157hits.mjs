// Run 157 HIT_FEEL: stand by a field foe, swing until a hit lands, and shoot the hit frame (red flash, freeze),
// then let the foe hit back and shoot that. node screenshots/_r157hits.mjs
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
await L(() => { window.__gameTest.store().grantSword(); window.__gameTest.live().god = true; });
if (process.argv[2] && process.argv[2] !== "meadow") { await L((w) => window.__gameTest.enter(w), process.argv[2]); await page.waitForTimeout(12000); }
const foes = await L(() => Object.entries(window.__gameTest.live().foeTrack).filter(([, p]) => p).map(([id, p]) => [id, p.x, p.z]));
console.log("foes", foes.length, foes.slice(0, 5)); await page.screenshot({ path: "/tmp/hs-start.png" }); console.log("me", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, y: l.y }; })));
const D = "screenshots/run157"; const DX = +(process.env.DX ?? 0), DZ = +(process.env.DZ ?? 1.1);
let got = { hit: false, hurt: false };
for (const f of foes.slice(+(process.env.SKIP ?? 0), +(process.env.SKIP ?? 0) + 6)) {
  for (let k = 0; k < 2; k++) { await L(([x, z, dx, dz]) => { const l = window.__gameTest.live(); l.warpTo = { x: x + dx, z: z + dz }; }, [f[1], f[2], DX, DZ]); await page.waitForTimeout(1500); }
  await page.waitForTimeout(3000); await page.screenshot({ path: "/tmp/hs-near.png" }); console.log("near", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, y: l.y }; })));
  const n0 = await L(() => window.__gameTest.live().foeFlashN);
  const hp0 = await L(() => window.__gameTest.store().hp);
  for (let s = 0; s < 14 && !got.hit; s++) {
    await L(([id, dx, dz]) => { const l = window.__gameTest.live(); const p = l.foeTrack[id]; if (p) { l.yaw = Math.atan2(l.x - p.x, l.z - p.z); l.x = p.x + dx; l.z = p.z + dz; } }, [f[0], DX, DZ]);
    await page.keyboard.down("KeyV"); await page.waitForTimeout(30); await page.keyboard.up("KeyV");
    await L(([id]) => { const l = window.__gameTest.live(); const p = l.foeTrack[id]; if (p) { l.jumpAtk = true; l.slash = { x: p.x, z: p.z, r: 1.2 }; } }, [f[0]]);
    for (let w = 0; w < 10; w++) {
      await page.waitForTimeout(40);
      const st = await L((id) => ({ n: window.__gameTest.live().foeFlashN, hp: window.__gameTest.store().hp, stop: window.__gameTest.live().hitStop, fhp: window.__gameTest.live().foeHp[id], hx: window.__gameTest.live().x, hz: window.__gameTest.live().z, fp: window.__gameTest.live().foeTrack[id], sw: window.__gameTest.live().swing }), f[0]);
      if (w === 0) console.log(JSON.stringify(st));
      if (!got.hit && (st.n > n0 || (st.fhp !== undefined && st.stop > 0.02))) { await page.screenshot({ path: `${D}/hit-sword.png` }); got.hit = true; console.log("hit", st); }
      if (!got.hurt && st.hp < hp0) { await page.screenshot({ path: `${D}/hit-hurt.png` }); got.hurt = true; console.log("hurt", st); }
    }
    await page.waitForTimeout(500);
  }
  if (got.hit) break;
}
console.log(JSON.stringify(got));
await browser.close();
