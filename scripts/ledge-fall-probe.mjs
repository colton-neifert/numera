// Run 205: ledge auto-jump check. Hero stands "on a platform" 1.6 m over open ground (grounded, floor drops away), runs forward.
// Pass = no upward float beyond the small OoT hop, lands within ~0.6 s. node scripts/ledge-fall-probe.mjs [speedKey]
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3000);
for (const [name, hold] of [["run", true], ["walk", false]]) {
  const r = await page.evaluate(async ([hold]) => {
    const l = window.__gameTest.live();
    Object.assign(l, { x: 20, z: 40, speed: 0, lock: null, hint: "", house: null }); l.warpTo = { x: 20, z: 40 };
    await new Promise((r) => setTimeout(r, 1500));
    const g = window.__groundAt?.(l.x, l.z);
    return { x: l.x, z: l.z, y: l.y, g, yaw: l.yaw };
  }, [hold]);
  console.log(name, "start", JSON.stringify(r));
  // lift the hero 1.6 m while "grounded" and push forward
  await page.evaluate(() => { const l = window.__gameTest.live(); l.y += 1.6; l.grounded = true; l.ledgeDropT = 0; });
  await page.keyboard.down("KeyW"); if (hold) await page.keyboard.down("ShiftLeft");
  const trace = await page.evaluate(async () => { const l = window.__gameTest.live(); const t0 = performance.now(); const a = []; const y0 = l.y; while (performance.now() - t0 < 1400) { a.push([Math.round(performance.now() - t0), +(l.y - y0).toFixed(2), +l.speed.toFixed(1), l.grounded ? 1 : 0, l.ledgeHops]); await new Promise((r) => requestAnimationFrame(r)); } return a; });
  await page.keyboard.up("KeyW"); if (hold) await page.keyboard.up("ShiftLeft");
  const up = Math.max(...trace.map((t) => t[1]));
  const ground = trace.find((t, i) => i > 3 && t[3] === 1);
  console.log(name, "maxRise", up, "landedAtMs", ground?.[0] ?? "no", "ledgeHops", trace.at(-1)[4], "minY", Math.min(...trace.map((t) => t[1])));
  console.log(JSON.stringify(trace.filter((_, i) => i % 6 === 0).slice(0, 14)));
}
await browser.close();
