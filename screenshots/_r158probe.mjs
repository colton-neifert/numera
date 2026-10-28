// Run 158: probe walkable points: PTS='[[x,z],...]' node screenshots/_r158probe.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 640, height: 400 } });
p.setDefaultTimeout(180000);
await p.goto(process.env.URL || "http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.waitForTimeout(2000);
for (const [x, z] of JSON.parse(process.env.PTS)) {
  await p.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x, z]);
  await p.waitForTimeout(2500);
  console.log(x, z, "->", await p.evaluate(() => { const l = window.__gameTest.live(); return [l.x.toFixed(2), l.z.toFixed(2), l.y.toFixed(2)].join(" "); }));
}
await b.close();
