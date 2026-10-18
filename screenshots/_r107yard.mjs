// Run 107: draw items in the cottage yards (MagicYard: lantern, timber, toadstools), baking off vs on, from the Oakstead square.
import { boot } from "./_r26lib.mjs";
import { place, burst } from "./_r94lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("high", { width: 960, height: 600 });
await place(L, 2, -120, Math.PI);
await page.waitForTimeout(15000);
await L(() => { window.__gameTest.live().paused = true; });
const out = {};
for (const on of [false, true]) {
  await L((on) => window.__staticMerge(on), on);
  await page.waitForTimeout(3000);
  out[on ? "baked" : "unbaked"] = await L(() => {
    const T = window.__three; const roots = new Set();
    T.scene.traverse((o) => { if (o.isPointLight && Math.abs(o.distance - 7) < 1e-3 && o.color.getHexString() === "ffb060") roots.add(o.parent.parent); });
    const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    let n = 0, sh = 0;
    for (const r of roots) r.traverse((o) => { if (o.isMesh && vis(o)) { n++; if (o.castShadow) sh++; } });
    return { yards: roots.size, drawItems: n, shadowCasters: sh };
  });
  console.log(on ? "baked" : "unbaked", JSON.stringify(out[on ? "baked" : "unbaked"]));
  const [u] = await burst(L, [-6, 6, -112], [-2, 1.5, -128], 1, 10);
  fs.writeFileSync(`screenshots/run107/yard-${on ? "baked" : "unbaked"}.jpg`, Buffer.from(u.split(",")[1], "base64"));
}
fs.writeFileSync("screenshots/run107/yard-merge.json", JSON.stringify(out, null, 1));
await browser.close();
