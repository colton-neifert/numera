import { boot } from "../run55/_lib.mjs";
const { browser, page, L } = await boot("low", { width: 320, height: 240 }, false);
await page.waitForTimeout(8000);
const r = await L(async () => { const F = await import("/src/game/world3d/field.ts"); const out = [];
  for (let x = -80; x <= 80; x += 4) for (let z = -120; z <= 60; z += 4) { let lo = 1e9, hi = -1e9; for (let a = 0; a < 16; a++) for (const rr of [2, 4, 6]) { const h = F.heightAt(x + rr * Math.cos(a * 0.39), z + rr * Math.sin(a * 0.39)); lo = Math.min(lo, h); hi = Math.max(hi, h); } out.push([hi - lo, x, z]); }
  out.sort((a, b) => a[0] - b[0]); return out.slice(0, 8); });
console.log(JSON.stringify(r)); await browser.close();
