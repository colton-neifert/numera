import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run272";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);

await page.evaluate(() => {
  const g = window.__gameTest;
  g.set({ hasSword: true, hasShield: true, hasWaterSuit: true, hasHeatSuit: true, hp: 40 });
  g.live().god = true;
  g.enter("marsh");
});
await page.waitForTimeout(7000);
for (let i = 0; i < 16; i++) {
  if (!(await page.evaluate(() => Boolean(window.__gameTest.live().story)))) break;
  await page.keyboard.press("Space");
  await page.waitForTimeout(350);
}
await page.evaluate(() => {
  const rt = window.__controlsTest.puzzle?.();
  if (rt) {
    rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; rt.hasBoss = true;
    try { rt.opened.add("foes"); rt.opened.add("sluice"); } catch {}
  }
});
const boss = await page.evaluate(async () => {
  const F = await import("/src/game/world3d/field.ts");
  return F.fieldActors("marsh").enemies.find((e) => /warden/.test(e.kind));
});
console.log("boss", JSON.stringify(boss));
for (let k = 0; k < 3; k++) {
  await page.evaluate(([x, z]) => {
    const l = window.__gameTest.live();
    l.god = true; l.paused = false; l.story = null;
    window.__controlsTest.warp?.(x, z);
    l.x = x; l.z = z; l.y = Math.max(l.y || 0, 1);
  }, [boss.x, boss.z + 8]);
  await page.waitForTimeout(1000);
  const z = await page.evaluate(() => window.__gameTest.live().z);
  console.log("warp", k, z);
  if (Math.abs(z - (boss.z + 8)) < 10) break;
}
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

async function frame(cam, name, want) {
  if (want) {
    for (let i = 0; i < 12; i++) {
      const pose = await page.evaluate((id) => window.__gameTest.live().foePose?.[id], boss.id);
      console.log("wait", name, pose);
      if (want.includes(pose)) break;
      await page.waitForTimeout(400);
    }
  }
  const s = await page.evaluate(({ id, cam, hold }) => {
    const l = window.__gameTest.live();
    const p = l.foeTrack[id] || hold;
    l.god = true;
    // stay a bit farther so we don't crowd the mid shot
    l.x = p.x + 0.4; l.z = p.z + 8.5; l.y = Math.max(l.y || 0, 0.5);
    const shot = { x: p.x + cam.x, y: cam.y, z: p.z + cam.z, lx: p.x + (cam.lx || 0), ly: cam.ly, lz: p.z + (cam.lz || 0) };
    l.shotCam = shot;
    window.__controlsTest.setShot?.(shot);
    l.yaw = Math.atan2(-(p.x - l.x), -(p.z - l.z));
    return { pose: l.foePose?.[id], p, title: l.bossTitle };
  }, { id: boss.id, cam, hold: { x: boss.x, z: boss.z } });
  await page.waitForTimeout(500);
  await page.evaluate(({ cam, p }) => {
    const shot = { x: p.x + cam.x, y: cam.y, z: p.z + cam.z, lx: p.x + (cam.lx || 0), ly: cam.ly, lz: p.z + (cam.lz || 0) };
    window.__gameTest.live().shotCam = shot;
    window.__controlsTest.setShot?.(shot);
  }, { cam, p: s.p });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 92 });
  console.log(name, JSON.stringify(s));
}

// mid-distance 3/4 — whole frog in frame
await frame({ x: 5.6, y: 3.2, z: 9.0, ly: 0.95, lz: 0.15 }, "frog-mid-threequarter", ["hiss", "tell", "yell", "walk", "idle"]);
await frame({ x: 0.4, y: 2.6, z: 8.6, ly: 0.95, lz: 0.2 }, "frog-mid-front", null);
await frame({ x: 7.8, y: 2.6, z: 2.2, ly: 0.95, lz: 0.1 }, "frog-mid-side", null);
// close-up of the face, but not cropped
await frame({ x: 2.8, y: 2.1, z: 4.8, ly: 1.15, lz: 0.35 }, "frog-close", ["hiss", "tell", "yell", "chase", "walk"]);
await frame({ x: 5.6, y: 3.2, z: 9.0, ly: 0.95, lz: 0.15 }, "frog-mid-hiss", ["hiss", "tell", "yell"]);

await browser.close();
console.log("done", out);
