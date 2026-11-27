import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run271";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 400)));

await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);

async function dismissStory() {
  for (let i = 0; i < 16; i++) {
    const story = await page.evaluate(() => Boolean(window.__gameTest.live().story));
    if (!story) break;
    await page.keyboard.press("Space");
    await page.waitForTimeout(400);
  }
}

async function shoot(world, prefix, angles) {
  await page.evaluate((w) => {
    const g = window.__gameTest;
    g.set({
      hasSword: true,
      hasShield: true,
      hasWaterSuit: true,
      hasHeatSuit: true,
      hasHook: true,
      hp: 40,
    });
    const l = g.live();
    l.god = true;
    l.hp = 40;
    g.enter(w);
  }, world);
  await page.waitForTimeout(7000);
  await dismissStory();
  await page.evaluate(() => {
    const rt = window.__controlsTest.puzzle?.();
    if (rt) {
      rt.platesOn = true;
      rt.switchOn = true;
      rt.hasKey = true;
      rt.switch2On = true;
      rt.eyeOn = true;
      rt.hasBoss = true;
      try { rt.opened.add("foes"); rt.opened.add("sluice"); rt.opened.add("key"); } catch {}
    }
  });
  const boss = await page.evaluate(async (w) => {
    const F = await import("/src/game/world3d/field.ts");
    return F.fieldActors(w).enemies.find((e) => /warden/.test(e.kind));
  }, world);
  console.log(world, "boss", JSON.stringify(boss));
  if (!boss) throw new Error("no warden in " + world);

  const zx = boss.x;
  const zz = boss.z + 7.5;
  for (let k = 0; k < 3; k++) {
    await page.evaluate(([x, z]) => {
      const l = window.__gameTest.live();
      l.god = true;
      l.hp = 40;
      l.paused = false;
      l.story = null;
      if (window.__controlsTest.warp) window.__controlsTest.warp(x, z);
      else l.warpTo = { x, z };
      l.x = x;
      l.z = z;
      l.y = Math.max(l.y || 0, 1);
      l.vx = 0;
      l.vz = 0;
    }, [zx, zz]);
    await page.waitForTimeout(1200);
    const pos = await page.evaluate(() => {
      const l = window.__gameTest.live();
      const c = window.__controlsTest.cam?.();
      return { x: l.x, y: l.y, z: l.z, swim: l.swim, cam: c, roomWarp: Boolean(l.roomWarp) };
    });
    console.log(world, "warp", k, JSON.stringify(pos));
    if (Math.abs(pos.z - zz) < 8) break;
  }

  await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

  // spend a couple seconds nearby so we can catch a tell/hiss or a planted walk
  for (let i = 0; i < 8; i++) {
    const pose = await page.evaluate((id) => window.__gameTest.live().foePose?.[id], boss.id);
    console.log(world, "wait-pose", pose);
    if (pose === "hiss" || pose === "tell" || pose === "yell" || pose === "idle" || pose === "sit") break;
    await page.waitForTimeout(400);
  }

  for (const a of angles) {
    const s = await page.evaluate(({ id, cam, hold }) => {
      const l = window.__gameTest.live();
      const p = l.foeTrack[id] || hold;
      l.god = true;
      l.paused = false;
      // keep the hero nearby so the arena stays loaded and the shot has scale
      if (p) {
        l.x = p.x + 0.4;
        l.z = p.z + 6.2;
        l.y = Math.max(l.y || 0, 0.5);
        l.shotCam = { x: p.x + cam.x, y: cam.y, z: p.z + cam.z, lx: p.x + (cam.lx || 0), ly: cam.ly, lz: p.z + (cam.lz || 0) };
        if (window.__controlsTest.setShot) window.__controlsTest.setShot(l.shotCam);
        l.yaw = Math.atan2(-(p.x - l.x), -(p.z - l.z));
      }
      const c = window.__controlsTest.cam?.();
      return { p, hp: l.foeHp?.[id], title: l.bossTitle, pose: l.foePose?.[id], hero: { x: l.x, z: l.z, y: l.y }, cam: c, shot: l.shotCam };
    }, { id: boss.id, cam: a.cam, hold: { x: boss.x, z: boss.z } });
    await page.waitForTimeout(700);
    // re-assert the camera in case something cleared it
    await page.evaluate(({ cam, p }) => {
      if (!p) return;
      const shot = { x: p.x + cam.x, y: cam.y, z: p.z + cam.z, lx: p.x + (cam.lx || 0), ly: cam.ly, lz: p.z + (cam.lz || 0) };
      window.__gameTest.live().shotCam = shot;
      window.__controlsTest.setShot?.(shot);
    }, { cam: a.cam, p: s.p || { x: boss.x, z: boss.z } });
    await page.waitForTimeout(250);
    const path = `${out}/${prefix}-${a.name}.jpg`;
    await page.screenshot({ path, type: "jpeg", quality: 90 });
    console.log(prefix, a.name, JSON.stringify(s));
  }
}

const frogAngles = [
  { name: "threequarter", cam: { x: 4.6, y: 3.1, z: 7.6, ly: 1.25, lz: 0.2 } },
  { name: "front", cam: { x: 0.35, y: 2.5, z: 7.2, ly: 1.15, lz: 0.2 } },
  { name: "close", cam: { x: 2.6, y: 2.3, z: 5.0, ly: 1.25, lz: 0.3 } },
  { name: "side", cam: { x: 6.8, y: 2.5, z: 1.4, ly: 1.2, lz: 0.2 } },
];
const rockAngles = [
  { name: "threequarter", cam: { x: 5.0, y: 3.8, z: 8.4, ly: 1.85, lz: 0.2 } },
  { name: "front", cam: { x: 0.4, y: 3.2, z: 8.0, ly: 1.75, lz: 0.2 } },
  { name: "close", cam: { x: 2.8, y: 2.9, z: 5.4, ly: 1.9, lz: 0.2 } },
  { name: "side", cam: { x: 7.4, y: 3.3, z: 1.6, ly: 1.8, lz: 0.2 } },
];

await shoot("marsh", "frog", frogAngles);
await shoot("crater", "rockgiant", rockAngles);

await browser.close();
console.log("done", out);
