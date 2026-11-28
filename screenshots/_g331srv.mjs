// Run 331 persistent shot server. Drop /tmp/g331/<id>.json = {shots:[...], eval:"js"}; result in /tmp/g331/<id>.out
import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("/tmp/g331", { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let page;

async function hideCheats(page) {
  await page.evaluate(() => {
    for (const b of document.querySelectorAll("button")) if (b.textContent?.trim() === "Cheats") {
      const box = b.closest("div.pointer-events-auto") || b.parentElement || b;
      box.style.display = "none";
    }
  });
}

async function boot(q) {
  if (page) { try { await page.close(); } catch {} }
  page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  page.on("console", (m) => { if (m.type() === "error") fs.appendFileSync("/tmp/g331/errors.log", "C " + m.text().slice(0, 300) + "\n"); });
  page.on("pageerror", (e) => fs.appendFileSync("/tmp/g331/errors.log", e.message.slice(0, 300) + "\n"));
  await page.goto(`http://127.0.0.1:8080/?quality=${q}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 300000 });
  await page.evaluate(() => { const g = window.__gameTest.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "wayMet"]) g.setQuest(k, 1); window.__gameTest.boot(); });
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three && window.__controlsTest, null, { timeout: 300000 });
  await page.waitForTimeout(3000);
}
let q = "high";
await boot(q);
await hideCheats(page);
fs.writeFileSync("/tmp/g331/ready", String(Date.now()));
while (true) {
  const files = fs.readdirSync("/tmp/g331").filter((f) => f.endsWith(".json"));
  for (const f of files) {
    const id = f.replace(".json", "");
    let job; try { job = JSON.parse(fs.readFileSync(`/tmp/g331/${f}`, "utf8")); } catch { continue; }
    fs.unlinkSync(`/tmp/g331/${f}`);
    let out = [];
    try {
      if (job.quit) { await browser.close(); process.exit(0); }
      if (job.reload) { q = job.q || q; await boot(q); out.push("reloaded"); }
      if (job.eval) out.push(JSON.stringify(await page.evaluate(job.eval)));
      for (const s of job.shots || []) {
        await page.evaluate((s) => { const l = window.__gameTest.live(); l.x = s.x; l.z = s.z; l.warpTo = { x: s.x, z: s.z }; l.yaw = s.yaw ?? 0; l.day = s.day ?? 0.42; l.night = false; l.hint = ""; l.house = null; l.shotCam = null; }, s);
        await page.waitForTimeout(s.settle ?? 2500);
        await hideCheats(page);
        if (s.cam) await page.evaluate((c) => {
          const H = window.__controlsTest?.getHeight || ((x, z) => window.__gameTest.live().y || 0);
          const l = window.__gameTest.live();
          l.shotCam = { x: c.x, y: c.y + H(c.x, c.z), z: c.z, lx: c.lx, ly: c.ly + H(c.lx, c.lz), lz: c.lz };
        }, s.cam);
        await page.waitForTimeout(s.wait ?? 2500);
        await page.screenshot({ path: s.path || `/workspace/numera/screenshots/run331/ground/${s.n}.jpg`, quality: 85, timeout: 240000, animations: "disabled" });
        out.push("shot " + s.n + " " + JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.y]; })));
      }
    } catch (e) { out.push("ERR " + String(e).slice(0, 300)); try { page = null; await boot(q); out.push("rebooted page; retry"); } catch (e2) { out.push("REBOOT FAIL " + String(e2).slice(0,200)); } }
    fs.writeFileSync(`/tmp/g331/${id}.out`, out.join("\n"));
  }
  await new Promise((r) => setTimeout(r, 300));
}
