import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run177/cliffs/solid";
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 140)));
await page.goto("http://127.0.0.1:8080/?gfx=high", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 120000 });
await page.waitForTimeout(2500);

const shots = [
  // Payton: chest + lamp + cliffs (spawn east)
  { name: "before-chest-lamps", at: [38, -52], look: [95, -28], day: 0.78 }, // pink-ish dusk
  { name: "before-chest-lamps-day", at: [38, -52], look: [95, -28], day: 0.45 },
  { name: "before-stone-road-close", at: [230, -8], look: [250, 2], day: 0.48 },
  { name: "before-east-field", at: [130, -35], look: [200, -10], day: 0.48 },
  { name: "before-oak-ring", at: [0, -100], look: [60, -100], day: 0.45 },
  { name: "before-field-ridge", at: [40, 20], look: [180, 40], day: 0.45 },
];

const stuckReport = [];
for (const s of shots) {
  await page.evaluate(([x, z, day]) => {
    const l = window.__gameTest.live();
    l.warpTo = { x, z };
    l.day = day;
    l.hint = "";
  }, [s.at[0], s.at[1], s.day]);
  await page.waitForTimeout(2800);
  await page.evaluate(([lx, lz, day]) => {
    const live = window.__gameTest.live();
    const y = live.y;
    const dx = lx - live.x, dz = lz - live.z;
    const d = Math.hypot(dx, dz) || 1;
    const cam = { x: live.x - dx / d * 14, y: y + 5.8, z: live.z - dz / d * 14, lx, ly: y + 6.5, lz };
    window.__cs && clearInterval(window.__cs);
    window.__cs = setInterval(() => {
      const l = window.__gameTest.live();
      l.shotCam = cam;
      l.day = day;
      l.hint = "";
    }, 80);
  }, [s.look[0], s.look[1], s.day]);
  await page.waitForTimeout(2800);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
  await page.evaluate(() => { clearInterval(window.__cs); window.__gameTest.live().shotCam = null; });
  console.log("shot", s.name);
}

// Stuck-gap probe: walk toward nearby cliff faces from chest/lamp area and measure pinch corridors
const probes = [
  { name: "east-of-chest", start: [42, -48], dirs: [[1,0],[1,0.3],[1,-0.3],[0.7,0.7]] },
  { name: "near-lamps-south", start: [5, -80], dirs: [[1,0],[-1,0],[0,1],[0,-1]] },
  { name: "look-at-cliff", start: [-32, -40], dirs: [[-1,0.2],[-1,0],[0,1]] },
  { name: "stone-road-mouth", start: [220, -15], dirs: [[1,0],[1,0.4],[0.5,-0.5]] },
  { name: "north-pass-mouth", start: [0, 155], dirs: [[0,1],[0.4,1],[-0.4,1]] },
];
for (const p of probes) {
  for (const dir of p.dirs) {
    await page.evaluate(([x, z]) => {
      const l = window.__gameTest.live();
      l.warpTo = { x, z };
      l.shotCam = null;
      l.hint = "";
    }, p.start);
    await page.waitForTimeout(1800);
    const yaw = Math.atan2(-dir[0], -dir[1]);
    await page.evaluate((yaw) => {
      window.__w = setInterval(() => { window.__gameTest.live().yaw = yaw; }, 40);
    }, yaw);
    await page.keyboard.down("w");
    await page.waitForTimeout(9000);
    await page.keyboard.up("w");
    const end = await page.evaluate(() => {
      clearInterval(window.__w);
      const l = window.__gameTest.live();
      return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2) };
    });
    // Try lateral wiggle to detect wedge (stuck if can't move sideways much)
    const wx0 = end.x, wz0 = end.z;
    await page.keyboard.down("a");
    await page.waitForTimeout(1500);
    await page.keyboard.up("a");
    const left = await page.evaluate(() => {
      const l = window.__gameTest.live();
      return { x: +l.x.toFixed(2), z: +l.z.toFixed(2) };
    });
    await page.evaluate(([x,z]) => { window.__gameTest.live().warpTo = { x, z }; }, [wx0, wz0]);
    await page.waitForTimeout(800);
    await page.keyboard.down("d");
    await page.waitForTimeout(1500);
    await page.keyboard.up("d");
    const right = await page.evaluate(() => {
      const l = window.__gameTest.live();
      return { x: +l.x.toFixed(2), z: +l.z.toFixed(2) };
    });
    const leftD = Math.hypot(left.x - wx0, left.z - wz0);
    const rightD = Math.hypot(right.x - wx0, right.z - wz0);
    const moved = Math.hypot(end.x - p.start[0], end.z - p.start[1]);
    stuckReport.push({
      probe: p.name,
      dir,
      start: p.start,
      end,
      moved: +moved.toFixed(2),
      leftD: +leftD.toFixed(2),
      rightD: +rightD.toFixed(2),
      wedge: leftD < 0.35 && rightD < 0.35 && moved > 2,
    });
    console.log("probe", p.name, dir, "moved", moved.toFixed(1), "L/R", leftD.toFixed(2), rightD.toFixed(2));
  }
}
fs.writeFileSync(`${OUT}/before-stuck.json`, JSON.stringify(stuckReport, null, 2));
console.log("wedges", stuckReport.filter((r) => r.wedge));
await browser.close();
console.log("done");
