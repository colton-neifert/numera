// Run 107 world tour: stand at each region centre and a few landmarks, real game camera, plus renderer numbers
// (draw calls, triangles, geometries, textures) and how fast game time moves (box fps proxy). ENV TAG, ONLY=name,...
import { boot } from "./_r26lib.mjs";
import { appModule, place } from "./_r94lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "tour";
fs.mkdirSync("screenshots/run107/tour", { recursive: true });
const { browser, page, L } = await boot("high", { width: 960, height: 600 });
await L(async (u) => { window.__LA = await import(u); }, await appModule(L, "/src/game/world3d/lands.ts"));
await L(() => { window.__gameTest.live().god = true; });
const lands = await L(() => Object.values(window.__LA.LANDS).map((l) => ({ name: l.id, x: l.x, z: l.z })));
const spots = [
  { name: "oak-square", x: 2, z: -126, yaw: 0 },
  { name: "oak-gate", x: 2, z: -104, yaw: Math.PI },
  { name: "castle-approach", x: 2, z: 30, yaw: 0 },
  { name: "drawbridge", x: 0, z: 14, yaw: 0 },
  { name: "stream-bridge", x: 70, z: -44, yaw: -Math.PI / 2 },
  { name: "balloon", x: 140, z: -34, yaw: -Math.PI * 0.75 },
  { name: "stream-e", x: 79, z: 47, yaw: -Math.PI * 0.62 },
  ...lands.map((l) => ({ ...l, x: l.x + 6, z: l.z + 6, yaw: 0.6 })),
].filter((s) => !process.env.ONLY || process.env.ONLY.split(",").includes(s.name));
const out = [];
for (const s of spots) {
  await place(L, s.x, s.z, s.yaw ?? 0);
  await page.waitForTimeout(12000);
  const a = await L(() => [performance.now(), window.__gameTest.live().playT]);
  await page.waitForTimeout(4000);
  const info = await L(([t0, p0]) => {
    const T = window.__three; const i = T.gl.info; const l = window.__gameTest.live();
    return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, gameRate: +((l.playT - p0) / ((performance.now() - t0) / 1000)).toFixed(3), at: [+l.x.toFixed(1), +l.z.toFixed(1)], swim: l.swim };
  }, a);
  await page.screenshot({ path: `screenshots/run107/tour/${TAG}-${s.name}.jpg`, type: "jpeg", quality: 70 });
  out.push({ ...s, ...info });
  console.log(s.name, JSON.stringify(info));
}
fs.writeFileSync(`screenshots/run107/${TAG}.json`, JSON.stringify(out, null, 1));
await browser.close();
