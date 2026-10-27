// Run 158: payOnce pays a find once per save, and the key survives a reload.
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 800, height: 500 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
const r1 = await p.evaluate(async () => {
  const d = await import("/src/game/world3d/discovery.ts");
  const { useGame } = await import("/src/game/store.ts");
  const c0 = useGame.getState().coins;
  const a = d.payOnce("qa-probe", 7);
  const b2 = d.payOnce("qa-probe", 7);
  const g = window.__gameTest.get();
  return { c0, a, b: b2, c1: useGame.getState().coins, gameCoins: g.coins, gameList: (g.openedChests ?? []).filter((k) => k.startsWith("pay:")), same: useGame.getState === (window.__useGame?.getState) };
});
console.log("first session", JSON.stringify(r1));
await p.waitForTimeout(3000);
await p.reload({ waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
const r2 = await p.evaluate(async () => {
  const { useGame } = await import("/src/game/store.ts");
  const d = await import("/src/game/world3d/discovery.ts");
  // continue the saved file without re-seeding it
  return { saved: (useGame.getState().openedChests ?? []).includes("pay:qa-probe"), again: d.payOnce("qa-probe", 7) };
});
console.log("after reload", JSON.stringify(r2));
await b.close();
