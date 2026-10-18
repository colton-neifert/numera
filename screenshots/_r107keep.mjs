// Run 107: draw items inside the keep and the gatehouse (jail) subtrees, baking off vs on (__staticMerge).
import { boot } from "./_r26lib.mjs";
import { appModule, place, burst } from "./_r94lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("high", { width: 960, height: 600 });
await L(async (u) => { window.__F = await import(u); }, await appModule(L, "/src/game/world3d/field.ts"));
await place(L, 0, 14, 0);
await page.waitForTimeout(15000);
await L(() => { window.__gameTest.live().paused = true; });
const out = {};
for (const on of [false, true]) {
  await L((on) => window.__staticMerge(on), on);
  await page.waitForTimeout(3000);
  out[on ? "baked" : "unbaked"] = await L(() => {
    const T = window.__three; const F = window.__F; const res = {};
    const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    T.scene.traverse((g) => {
      if (!g.isGroup || Math.abs(g.position.x) > 1e-3) return;
      const name = Math.abs(g.position.z - F.KEEP_Z) < 1e-3 && Math.abs(g.scale.x - 0.92) < 1e-3 ? "keep" : Math.abs(g.position.z - F.JAIL_Z) < 1e-3 && g.children.length >= 1 && g.children[0].isGroup ? "gatehouse" : null;
      if (!name || res[name]) return;
      let n = 0, sh = 0, tris = 0;
      g.traverse((o) => { if ((o.isMesh || o.isLine) && vis(o)) { n++; if (o.castShadow) sh++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
      res[name] = { drawItems: n, shadowCasters: sh, tris: Math.round(tris) };
    });
    return res;
  });
  console.log(on ? "baked" : "unbaked", JSON.stringify(out[on ? "baked" : "unbaked"]));
  const KZ = await L(() => window.__F.KEEP_Z); const JZ = await L(() => window.__F.JAIL_Z);
  const [u] = await burst(L, [34, 22, Math.min(KZ, JZ) - 40], [0, 7, (KZ + JZ) / 2], 1, 10);
  fs.writeFileSync(`screenshots/run107/keep-${on ? "baked" : "unbaked"}.jpg`, Buffer.from(u.split(",")[1], "base64"));
}
fs.writeFileSync("screenshots/run107/keep-merge.json", JSON.stringify(out, null, 1));
await browser.close();
