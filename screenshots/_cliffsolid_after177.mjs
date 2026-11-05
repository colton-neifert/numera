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
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 120000 });
await page.waitForTimeout(3000);

const shots = [
  { name: "after-spawn-east", at: [40, -50], look: [95, -28], day: 0.45 },
  { name: "after-chest-lamps-dusk", at: [42, -55], look: [100, -30], day: 0.78 },
  { name: "after-stone-road-close", at: [230, -8], look: [250, 2], day: 0.48 },
  { name: "after-stone-road-arch", at: [205, -18], look: [248, -5], day: 0.48 },
  { name: "after-east-field", at: [130, -35], look: [200, -10], day: 0.48 },
  { name: "after-field-ridge", at: [40, 20], look: [180, 40], day: 0.45 },
  { name: "after-oak-ring", at: [20, 40], look: [80, 100], day: 0.45 },
  { name: "after-waste-arch", at: [118, -48], look: [130, -52], day: 0.78 },
  { name: "after-north-pass", at: [5, 150], look: [0, 175], day: 0.48 },
];

for (const s of shots) {
  await page.evaluate(([x, z, day]) => {
    const l = window.__gameTest.live();
    l.warpTo = { x, z };
    l.day = day;
    l.hint = "";
  }, [s.at[0], s.at[1], s.day]);
  await page.waitForTimeout(3000);
  await page.evaluate(([lx, lz, day]) => {
    const live = window.__gameTest.live();
    const y = live.y;
    const dx = lx - live.x, dz = lz - live.z;
    const d = Math.hypot(dx, dz) || 1;
    const cam = { x: live.x - dx / d * 16, y: y + 5.6, z: live.z - dz / d * 16, lx, ly: y + 7.2, lz };
    window.__cs && clearInterval(window.__cs);
    window.__cs = setInterval(() => {
      const l = window.__gameTest.live();
      l.shotCam = cam;
      l.day = day;
      l.hint = "";
    }, 80);
  }, [s.look[0], s.look[1], s.day]);
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
  await page.evaluate(() => { clearInterval(window.__cs); window.__gameTest.live().shotCam = null; });
  console.log("shot", s.name);
}

const probes = [
  { name: "spawn-east-cliff", start: [55, -45], dir: [1, 0.15] },
  { name: "waste-arch-side", start: [124, -50], dir: [0.3, -1] },
  { name: "waste-arch-shoulder", start: [127, -54], dir: [0, -1] },
  { name: "stone-road-pier", start: [238, -8], dir: [1, 0.2] },
  { name: "field-village-gate", start: [5, -55], dir: [0, 1] },
  { name: "field-meadow-gate", start: [160, 85], dir: [1, 0] },
];
const report = [];
for (const p of probes) {
  await page.evaluate(([x, z]) => {
    const l = window.__gameTest.live();
    l.warpTo = { x, z };
    l.day = 0.45;
    l.shotCam = null;
  }, p.start);
  await page.waitForTimeout(2000);
  const yaw = Math.atan2(-p.dir[0], -p.dir[1]);
  await page.evaluate((yaw) => {
    window.__w = setInterval(() => { window.__gameTest.live().yaw = yaw; }, 40);
  }, yaw);
  await page.keyboard.down("w");
  await page.waitForTimeout(8000);
  await page.keyboard.up("w");
  const end = await page.evaluate(() => {
    clearInterval(window.__w);
    const l = window.__gameTest.live();
    return { x: +l.x.toFixed(2), z: +l.z.toFixed(2) };
  });
  const wx0 = end.x, wz0 = end.z;
  await page.keyboard.down("a"); await page.waitForTimeout(1600); await page.keyboard.up("a");
  const left = await page.evaluate(() => ({ x: window.__gameTest.live().x, z: window.__gameTest.live().z }));
  await page.evaluate(([x,z]) => { window.__gameTest.live().warpTo = { x, z }; }, [wx0, wz0]);
  await page.waitForTimeout(700);
  await page.keyboard.down("d"); await page.waitForTimeout(1600); await page.keyboard.up("d");
  const right = await page.evaluate(() => ({ x: window.__gameTest.live().x, z: window.__gameTest.live().z }));
  const leftD = Math.hypot(left.x - wx0, left.z - wz0);
  const rightD = Math.hypot(right.x - wx0, right.z - wz0);
  const moved = Math.hypot(end.x - p.start[0], end.z - p.start[1]);
  const row = { probe: p.name, end, moved: +moved.toFixed(2), leftD: +leftD.toFixed(2), rightD: +rightD.toFixed(2), wedge: leftD < 0.4 && rightD < 0.4 && moved > 1.5 };
  report.push(row);
  console.log(JSON.stringify(row));
}
fs.writeFileSync(`${OUT}/after-stuck.json`, JSON.stringify(report, null, 2));
await browser.close();
console.log("done shots");
