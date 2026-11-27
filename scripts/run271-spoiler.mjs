import { chromium } from "playwright";
import { mkdirSync, copyFileSync } from "fs";

const out = "screenshots/run271";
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

async function setup(world) {
  await page.evaluate((w) => {
    const g = window.__gameTest;
    g.set({ hasSword: true, hasShield: true, hasWaterSuit: true, hasHeatSuit: true, hp: 40 });
    g.live().god = true;
    g.enter(w);
  }, world);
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
  const boss = await page.evaluate(async (w) => {
    const F = await import("/src/game/world3d/field.ts");
    return F.fieldActors(w).enemies.find((e) => /warden/.test(e.kind));
  }, world);
  for (let k = 0; k < 3; k++) {
    await page.evaluate(([x, z]) => {
      const l = window.__gameTest.live();
      l.god = true; l.paused = false; l.story = null;
      window.__controlsTest.warp?.(x, z);
      l.x = x; l.z = z; l.y = Math.max(l.y || 0, 1);
    }, [boss.x, boss.z + 7.5]);
    await page.waitForTimeout(1000);
    const z = await page.evaluate(() => window.__gameTest.live().z);
    if (Math.abs(z - (boss.z + 7.5)) < 10) break;
  }
  await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
  return boss;
}

async function frame(boss, cam, name) {
  const s = await page.evaluate(({ id, cam, hold }) => {
    const l = window.__gameTest.live();
    const p = l.foeTrack[id] || hold;
    l.god = true;
    l.x = p.x + 0.3; l.z = p.z + 6.4; l.y = Math.max(l.y || 0, 0.5);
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
  await page.waitForTimeout(200);
  const path = `${out}/${name}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 92 });
  console.log(name, JSON.stringify(s));
  return s;
}

const frog = await setup("marsh");
// wait for a tell or a clear planted pose
for (let i = 0; i < 10; i++) {
  const pose = await page.evaluate((id) => window.__gameTest.live().foePose?.[id], frog.id);
  console.log("frog pose", pose);
  if (pose === "hiss" || pose === "tell" || pose === "yell") break;
  await page.waitForTimeout(350);
}
await frame(frog, { x: 3.6, y: 2.35, z: 5.6, ly: 1.15, lz: 0.15 }, "frog-portrait");
await frame(frog, { x: 5.0, y: 2.9, z: 7.4, ly: 1.2, lz: 0.1 }, "frog-wide");

const rock = await setup("crater");
for (let i = 0; i < 14; i++) {
  const pose = await page.evaluate((id) => window.__gameTest.live().foePose?.[id], rock.id);
  console.log("rock pose", pose);
  if (pose === "walk" || pose === "chase" || pose === "hiss" || pose === "tell" || pose === "yell" || pose === "swipe") break;
  await page.waitForTimeout(400);
}
// cameras biased toward the open glowing path, avoiding the pit pillars
await frame(rock, { x: 4.2, y: 3.4, z: 7.2, ly: 1.85, lz: 0.15 }, "rock-portrait");
await frame(rock, { x: 5.6, y: 3.6, z: 8.2, ly: 1.8, lz: 0.1 }, "rock-wide");
await frame(rock, { x: -4.4, y: 3.4, z: 7.0, ly: 1.85, lz: 0.15 }, "rock-portrait-l");

await browser.close();
console.log("spoiler frames done");
