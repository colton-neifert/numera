import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run273";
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
await page.waitForFunction(() => Boolean(window.__controlsTest?.warp) && Boolean(window.__gameTest?.live), null, { timeout: 30000 });

// Warp in and let the frog's own intro camera play.
for (let k = 0; k < 3; k++) {
  await page.evaluate(([x, z]) => {
    const l = window.__gameTest.live();
    l.god = true; l.paused = false; l.story = null;
    l.shotCam = null;
    window.__controlsTest?.warp?.(x, z);
    l.x = x; l.z = z; l.y = Math.max(l.y || 0, 1);
  }, [boss.x, boss.z + 10]);
  await page.waitForTimeout(800);
  const z = await page.evaluate(() => window.__gameTest.live().z);
  console.log("warp", k, z);
  if (Math.abs(z - (boss.z + 10)) < 12) break;
}

// Intro: leave the HUD (boss title) visible, don't overwrite shotCam.
await page.waitForTimeout(700);
const introInfo = await page.evaluate((id) => {
  const l = window.__gameTest.live();
  const p = l.foeTrack[id] || null;
  return { title: l.bossTitle, shot: l.shotCam, p, pose: l.foePose?.[id], hx: l.x, hz: l.z, hy: l.y };
}, boss.id);
console.log("intro state", JSON.stringify(introInfo));
await page.screenshot({ path: `${out}/frog-intro.jpg`, type: "jpeg", quality: 92 });
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/frog-intro-b.jpg`, type: "jpeg", quality: 92 });
console.log("wrote frog-intro.jpg");

// Wait out the intro cam (~2.1 s) then take mid 3/4 with the hero in frame for scale.
await page.waitForTimeout(1800);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

async function frame(cam, name, heroOff, want) {
  if (want) {
    for (let i = 0; i < 16; i++) {
      const pose = await page.evaluate((id) => window.__gameTest.live().foePose?.[id], boss.id);
      console.log("wait", name, pose);
      if (want.includes(pose)) break;
      await page.waitForTimeout(350);
    }
  }
  const s = await page.evaluate(({ id, cam, hold, heroOff }) => {
    const l = window.__gameTest.live();
    const p = l.foeTrack[id] || hold;
    l.god = true;
    l.x = p.x + heroOff.x;
    l.z = p.z + heroOff.z;
    l.y = Math.max(l.y || 0, 0.5);
    l.yaw = Math.atan2(-(p.x - l.x), -(p.z - l.z));
    const shot = { x: p.x + cam.x, y: cam.y, z: p.z + cam.z, lx: p.x + (cam.lx || 0), ly: cam.ly, lz: p.z + (cam.lz || 0) };
    l.shotCam = shot;
    window.__controlsTest.setShot?.(shot);
    return { pose: l.foePose?.[id], p, title: l.bossTitle, hx: l.x, hz: l.z };
  }, { id: boss.id, cam, hold: { x: boss.x, z: boss.z }, heroOff });
  await page.waitForTimeout(450);
  await page.evaluate(({ cam, p }) => {
    const shot = { x: p.x + cam.x, y: cam.y, z: p.z + cam.z, lx: p.x + (cam.lx || 0), ly: cam.ly, lz: p.z + (cam.lz || 0) };
    window.__gameTest.live().shotCam = shot;
    window.__controlsTest.setShot?.(shot);
  }, { cam, p: s.p });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 92 });
  console.log(name, JSON.stringify(s));
}

const hero = { x: 2.4, z: 7.4 };
const stand = ["walk", "chase", "idle", "hiss", "tell", "yell"];
// mid-distance 3/4 — bigger frog + hero for scale
await frame({ x: 8.4, y: 5.6, z: 14.0, ly: 2.15, lz: 1.4 }, "frog-mid-threequarter", hero, stand);
await frame({ x: 1.2, y: 4.8, z: 14.8, ly: 2.1, lz: 0.8 }, "frog-mid-front", { x: 1.8, z: 7.6 }, stand);
await frame({ x: 12.0, y: 4.6, z: 4.2, ly: 2.1, lz: 0.5 }, "frog-mid-side", { x: 3.6, z: 5.6 }, stand);
await frame({ x: 7.0, y: 5.0, z: 11.6, ly: 2.0, lz: 1.1 }, "frog-mid-close3q", hero, stand);

await browser.close();
console.log("done", out);
