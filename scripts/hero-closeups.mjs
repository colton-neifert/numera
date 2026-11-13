// Run 197: close-up hero turnaround at idle / walk / run in /charlab (one page load per anim; the camera is
// moved with history.replaceState since the lab camera reads the URL each frame).
// node scripts/hero-closeups.mjs OUTDIR [anims=idle,walk,run] [views=front,back,left,right,q34,q34b]
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = process.argv[2] ?? "screenshots/run197/close";
const anims = (process.argv[3] ?? "idle,walk,run").split(",");
const views = (process.argv[4] ?? "front,back,left,right,q34,q34b").split(",");
const D = Number(process.env.DIST ?? 2.7), TY = Number(process.env.TY ?? 0.92), CY = Number(process.env.CY ?? 1.15);
const TIMES = (process.env.TIMES ?? "0").split(",").map(Number);
const CAM = {
  front: [0, -1], back: [0, 1], left: [-1, 0], right: [1, 0],
  q34: [-0.72, -0.7], q34b: [0.72, 0.7], q34r: [0.72, -0.7],
};
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 640, height: 760 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
for (const anim of anims) {
  const [vx, vz] = CAM[views[0]];
  const q = (v) => { const [x, z] = CAM[v]; return `p=${(x * D).toFixed(3)},${CY},${(z * D).toFixed(3)}&t=0,${TY},0&fov=30`; };
  await page.goto(`http://127.0.0.1:8080/charlab?who=hero&cam=custom&hold=${process.env.HOLD || "none"}&anim=${anim}&${q(views[0])}${process.env.XQ || ""}&t0=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector("canvas", { timeout: 90000 });
  await page.waitForTimeout(3500);
  void vx; void vz;
  for (const v of views) {
    await page.evaluate((qs) => history.replaceState(null, "", `/charlab?who=hero&cam=custom&hold=${process.env.HOLD || "none"}&anim=${qs.anim}&${qs.q}${qs.x}`), { anim, q: q(v), x: process.env.XQ || "" });
    for (const [i, t] of TIMES.entries()) {
      await page.waitForTimeout(i === 0 ? 450 : t);
      const url = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/jpeg", 0.9));
      const name = `${anim}-${v}${TIMES.length > 1 ? "-" + i : ""}.jpg`;
      writeFileSync(`${OUT}/${name}`, Buffer.from(url.split(",")[1], "base64"));
      console.log(name);
    }
  }
}
await browser.close();
