// Run 107: same view, static baking off vs on (window.__staticMerge), renderer calls and triangles each way.
import { boot } from "./_r26lib.mjs";
import { place } from "./_r94lib.mjs";
import fs from "fs";
const [X, Z, YAW] = (process.env.AT || "0,14,0").split(",").map(Number);
const TAG = process.env.TAG || "merge";
const { browser, page, L } = await boot("high", { width: 960, height: 600 });
await place(L, X, Z, YAW);
await page.waitForTimeout(15000);
const res = {};
for (const on of [false, true, false, true]) {
  await L((on) => { window.__staticMerge(on); window.__gameTest.live().paused = true; }, on);
  await page.waitForTimeout(5000);
  const i = await L(() => { const T = window.__three; T.gl.info.autoReset = false; T.gl.info.reset(); T.gl.render(T.scene, T.camera); const r = { calls: T.gl.info.render.calls, tris: T.gl.info.render.triangles }; T.gl.info.autoReset = true; return r; });
  await page.screenshot({ path: `screenshots/run107/${TAG}-${on ? "on" : "off"}.jpg`, type: "jpeg", quality: 75 });
  res[on ? "on" : "off"] = i;
  console.log(on ? "baked" : "unbaked", JSON.stringify(i));
}
fs.writeFileSync(`screenshots/run107/${TAG}.json`, JSON.stringify(res, null, 1));
await browser.close();
