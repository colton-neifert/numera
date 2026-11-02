import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 720 } });
p.on("console", (m) => console.log("C:", m.text().slice(0, 1500)));
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 120000 });
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(() => {
  const proto = Object.getPrototypeOf(Object.getPrototypeOf(window.__scene)); // Object3D.prototype
  const descs = Object.getOwnPropertyDescriptor(proto, "visible");
  Object.defineProperty(proto, "visible", { configurable: true, get() { return this.__v ?? true; }, set(x) {
    if (x === false && this.isMesh && this.material && this.material.alphaTest > 0.4 && this.material.map) console.log("HIDE mask-like\n" + new Error().stack.split("\n").slice(1, 12).join("\n"));
    this.__v = x; } });
  // existing objects keep own props; only new ones use the accessor (constructor assigns visible)
});
await p.evaluate(() => window.__gameTest.set({ heroOutfit: "skull", wearSuit: "" }));
await p.waitForTimeout(6000);
await b.close();
